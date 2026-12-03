// Consulta pública de un pedido: validación de la entrada y armado de lo que se
// puede mostrar. La usan el formulario y la ruta /api/pedidos/consulta. Imports
// relativos porque vitest no resuelve los alias.

import {
  ETIQUETAS_METODO,
  esNumeroDePedido,
  estadoVisible,
  textoDomicilio,
  type EstadoPedido,
  type MetodoEntrega,
} from "../admin/estado-pedido";
import { formatCOP, formatFechaHora } from "../format";
import { EMAIL } from "./validar-entrada";

// En el orden del formulario: el primero con error recibe el foco.
export const ORDEN_CAMPOS_CONSULTA = ["numero", "email", "turnstileToken"] as const;

export type CampoConsulta = (typeof ORDEN_CAMPOS_CONSULTA)[number];

export type DatosConsulta = {
  numero: string;
  email: string;
  turnstileToken: string;
};

export type ResultadoConsulta =
  | { datos: DatosConsulta }
  | { errores: Partial<Record<CampoConsulta, true>> };

const recortar = (valor: unknown) =>
  typeof valor === "string" ? valor.trim() : "";

export function validarConsulta(cuerpo: unknown): ResultadoConsulta {
  const c = (
    typeof cuerpo === "object" && cuerpo !== null && !Array.isArray(cuerpo)
      ? cuerpo
      : {}
  ) as Record<string, unknown>;
  const errores: Partial<Record<CampoConsulta, true>> = {};

  const numero = recortar(c.numero).toUpperCase();
  if (!esNumeroDePedido(numero)) errores.numero = true;

  // En minúsculas, igual que se guarda al crear el pedido.
  const email = recortar(c.email).toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) errores.email = true;

  const turnstileToken = recortar(c.turnstileToken);
  if (!turnstileToken || turnstileToken.length > 2048) {
    errores.turnstileToken = true;
  }

  if (Object.keys(errores).length > 0) return { errores };
  return { datos: { numero, email, turnstileToken } };
}

// Los dos estados de Ribisoft son internos y vienen después del pago: para el
// comprador, su pedido está pagado y en preparación.
const EN_PREPARACION = "Pago confirmado. Estamos preparando tu pedido.";

const ESTADOS: Record<EstadoPedido, string> = {
  pendiente_pago: "Pendiente de pago.",
  pagado: EN_PREPARACION,
  enviado_a_ribisoft: EN_PREPARACION,
  error_envio_ribisoft: EN_PREPARACION,
  enviado: "Tu pedido fue enviado.",
  entregado: "Tu pedido fue entregado.",
  vencido: "El plazo para pagar venció.",
  cancelado: "El pedido fue cancelado.",
};

/** Columnas que se leen para la consulta: nada de dirección, documento ni teléfono. */
export const COLUMNAS_CONSULTA = `email, estado, creado_en, vence_en, metodo_entrega, total_cop,
  pedido_items (nombre_producto, presentacion, aroma, cantidad),
  pedido_eventos (estado_nuevo, nota)`;

export type PedidoConsultado = {
  email: string;
  estado: EstadoPedido;
  creado_en: string;
  vence_en: string;
  metodo_entrega: MetodoEntrega;
  total_cop: number;
  pedido_items: {
    nombre_producto: string;
    presentacion: string;
    aroma: string | null;
    cantidad: number;
  }[];
  pedido_eventos: { estado_nuevo: EstadoPedido; nota: string | null }[];
};

/** Lo único que viaja al navegador, ya formateado. */
export type ResumenPedido = {
  numero: string;
  estado: string;
  fecha: string;
  productos: { descripcion: string; cantidad: number }[];
  total: string;
  metodo: string;
  /** Aviso del flete, que no está en el total; solo en envíos a otra ciudad. */
  flete: string | null;
  /** Guía o nota del envío; solo mientras el pedido está enviado. */
  nota: string | null;
};

/**
 * Devuelve null si no hay pedido o el correo no es el suyo: quien consulta no
 * puede distinguir un caso del otro. El correo se compara aquí y no en la
 * consulta, porque un filtro de PostgREST viaja en la URL.
 */
export function resumirPedido(
  numero: string,
  email: string,
  pedido: PedidoConsultado | null,
  ahora: Date,
): ResumenPedido | null {
  if (!pedido || pedido.email.trim().toLowerCase() !== email) return null;
  return armarResumen(numero, pedido, ahora);
}

/** Quien llama debe haber comprobado antes que el pedido es de quien lo pide. */
export function armarResumen(
  numero: string,
  pedido: Omit<PedidoConsultado, "email">,
  ahora: Date,
): ResumenPedido {
  const estado = estadoVisible(pedido, ahora);
  const envio =
    estado === "enviado"
      ? pedido.pedido_eventos.find((e) => e.estado_nuevo === "enviado")
      : undefined;

  return {
    numero,
    estado: ESTADOS[estado],
    fecha: formatFechaHora(pedido.creado_en),
    productos: pedido.pedido_items.map((i) => ({
      descripcion: [i.nombre_producto, i.presentacion, i.aroma]
        .filter(Boolean)
        .join(" · "),
      cantidad: i.cantidad,
    })),
    total: formatCOP(pedido.total_cop),
    metodo: ETIQUETAS_METODO[pedido.metodo_entrega],
    // El mismo texto que lleva el correo del pedido.
    flete:
      pedido.metodo_entrega === "envio_otra_ciudad"
        ? textoDomicilio(pedido.metodo_entrega, 0)
        : null,
    nota: envio?.nota ?? null,
  };
}
