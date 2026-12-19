import "server-only";
// Cliente de Mercado Pago (Checkout Pro, API de Orders). Es la única puerta al
// SDK: el resto del código importa de aquí, nunca de "mercadopago".

import {
  MercadoPagoConfig,
  MercadoPagoError,
  MPAuthenticationError,
  MPConnectionError,
  MPForbiddenError,
  Order,
} from "mercadopago";
import type { Item } from "mercadopago/dist/clients/order/commonTypes";
import { armarItems, armarPayer, type ArticuloPedido, type DatosComprador } from "./comprador.ts";
import { leerConfigMercadoPago } from "./config.ts";
import { estadoDeOrder, type EstadoMp } from "./estados.ts";

const TIMEOUT_MS = 10_000;
/** Tipos de medio de pago excluidos de la order (config.payment_method.not_allowed_types). */
const TIPOS_DE_PAGO_LENTOS = ["ticket", "atm"];

export type CodigoErrorMp = "MP_RED" | "MP_AUTENTICACION" | "MP_RECHAZO" | "MP_DESCONOCIDO";

/** Error ya clasificado: sin cuerpos de respuesta, correos ni el token. */
export class ErrorMercadoPago extends Error {
  readonly code: CodigoErrorMp;
  readonly status: number | null;
  constructor(code: CodigoErrorMp, status: number | null) {
    super(`Mercado Pago: ${code}${status ? ` (HTTP ${status})` : ""}`);
    this.name = "ErrorMercadoPago";
    this.code = code;
    this.status = status;
  }
}

function clasificar(error: unknown): ErrorMercadoPago {
  if (error instanceof ErrorMercadoPago) return error;
  if (error instanceof MPConnectionError) return new ErrorMercadoPago("MP_RED", null);
  if (error instanceof MercadoPagoError) {
    const status = error.status;
    if (error instanceof MPAuthenticationError || error instanceof MPForbiddenError) {
      return new ErrorMercadoPago("MP_AUTENTICACION", status);
    }
    // 429 y 5xx son fallos del servicio o de la conexión; el resto, rechazo de la petición.
    if (status === 429 || status >= 500) return new ErrorMercadoPago("MP_RED", status);
    return new ErrorMercadoPago("MP_RECHAZO", status);
  }
  return new ErrorMercadoPago("MP_DESCONOCIDO", null);
}

function clienteOrders() {
  const config = leerConfigMercadoPago(process.env);
  // Sin reintentos del SDK: el tiempo total queda acotado a TIMEOUT_MS.
  const cliente = new MercadoPagoConfig({ accessToken: config.accessToken });
  return { orders: new Order(cliente), siteUrl: config.siteUrl };
}

async function llamar<T>(accion: () => Promise<T>): Promise<T> {
  try {
    return await accion();
  } catch (error) {
    throw clasificar(error);
  }
}

const opciones = (idempotencyKey: string) => ({
  timeout: TIMEOUT_MS,
  maxRetries: 0,
  idempotencyKey,
});

/** Duración ISO 8601 en minutos enteros (mínimo 1) hasta `venceEn`. */
export function duracionHasta(venceEn: Date, ahora: Date): string {
  const minutos = Math.max(1, Math.ceil((venceEn.getTime() - ahora.getTime()) / 60_000));
  return `PT${minutos}M`;
}

export async function crearOrder(datos: {
  pedidoId: string;
  numero: string;
  totalCop: number;
  /** Datos del comprador ya validados por el pedido. */
  comprador: DatosComprador;
  /** Productos del pedido (de la base de datos). Sin ellos, va un ítem único. */
  articulos?: ArticuloPedido[];
  domicilioCop?: number;
  venceEn: Date;
  /** Clave que acompaña el retorno del comprador para poder consultar el pedido. */
  tokenRetorno: string;
  /** Solo para pruebas. */
  ahora?: Date;
}): Promise<{ orderId: string; checkoutUrl: string }> {
  const { orders, siteUrl } = clienteOrders();
  const retorno = `${siteUrl}/pago/resultado?pedido=${encodeURIComponent(datos.numero)}&c=${encodeURIComponent(datos.tokenRetorno)}`;
  // La referencia pide los montos como texto y sin decimales.
  const total = String(datos.totalCop);

  const respuesta = await llamar(() =>
    orders.create({
      body: {
        type: "online",
        processing_mode: "manual",
        total_amount: total,
        external_reference: datos.numero,
        payer: armarPayer(datos.comprador),
        // Sin currency_id: la order de Checkout Pro lo rechaza (400, unsupported_properties).
        items: armarItems({
          numero: datos.numero,
          totalCop: datos.totalCop,
          articulos: datos.articulos,
          domicilioCop: datos.domicilioCop,
        }) as unknown as Item[],
        expiration_time: duracionHasta(datos.venceEn, datos.ahora ?? new Date()),
        config: {
          online: {
            success_url: retorno,
            failure_url: retorno,
            pending_url: retorno,
            auto_return: "all",
          },
          // Efectivo (ticket) y cajero (atm) se acreditan en horas o días: no caben
          // en la ventana de 15 minutos de la order.
          payment_method: { not_allowed_types: TIPOS_DE_PAGO_LENTOS },
        },
      },
      requestOptions: opciones(datos.pedidoId),
    }),
  );

  if (!respuesta.id || !respuesta.checkout_url) {
    throw new ErrorMercadoPago("MP_DESCONOCIDO", null);
  }
  return { orderId: respuesta.id, checkoutUrl: respuesta.checkout_url };
}

export async function consultarOrder(orderId: string): Promise<{
  orderId: string;
  numero: string | null;
  estado: EstadoMp;
  montoCop: number | null;
}> {
  const { orders } = clienteOrders();
  const respuesta = await llamar(() =>
    orders.get({ id: orderId, requestOptions: { timeout: TIMEOUT_MS, maxRetries: 0 } }),
  );
  const { estado, montoCop } = estadoDeOrder(respuesta);
  return { orderId, numero: respuesta.external_reference ?? null, estado, montoCop };
}

/**
 * Campos de la order tal como los devuelve Mercado Pago, para revisarla a mano
 * (scripts/mp-sandbox.ts). Solo estados, vencimiento y montos: nada de datos
 * del comprador.
 */
export async function diagnosticoOrder(orderId: string) {
  const { orders } = clienteOrders();
  const o = await llamar(() =>
    orders.get({ id: orderId, requestOptions: { timeout: TIMEOUT_MS, maxRetries: 0 } }),
  );
  return {
    status: o.status,
    status_detail: o.status_detail,
    expiration_time: o.expiration_time,
    total_amount: o.total_amount,
    total_paid_amount: o.total_paid_amount,
    pagos: (o.transactions?.payments ?? []).map((p) => ({
      status: p.status,
      status_detail: p.status_detail,
    })),
  };
}

export async function cancelarOrder(orderId: string): Promise<void> {
  const { orders } = clienteOrders();
  await llamar(() => orders.cancel({ id: orderId, requestOptions: opciones(`cancelar-${orderId}`) }));
}

/** Reembolso total. La llave fija evita que se devuelva dos veces. */
export async function reembolsarOrder(orderId: string): Promise<void> {
  const { orders } = clienteOrders();
  await llamar(() => orders.refund({ id: orderId, requestOptions: opciones(`reembolso-${orderId}`) }));
}
