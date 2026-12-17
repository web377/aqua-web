import "server-only";
// Pone al día un pedido con lo que Mercado Pago dice de su order. Lo llaman el
// webhook, la pantalla de espera y el cron: el estado siempre se le consulta a
// Mercado Pago, nunca se toma de lo que llegue en la petición.

import { after } from "next/server";
import {
  correoAvisoPedidoAqua,
  correoAvisoReembolso,
  correoDeEstadoPedido,
} from "@/lib/correo/eventos";
import { enviarPagadoARibi } from "@/lib/ribi/envio-pedido";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import {
  consultarOrder,
  ErrorMercadoPago,
  reembolsarOrder,
} from "./mercadopago/cliente";

/** Lo que devuelve actualizar_pago_mp (migración 0020). */
export type ResultadoPagoMp =
  | "pagado"
  | "cancelado"
  | "reembolsado"
  | "en_espera"
  | "sin_cambios"
  | "reembolsar_monto"
  | "reembolsar_tarde";

// Los errores se registran con el número y un código: nunca cuerpos, correos ni
// el mensaje de la base, que podrían traer datos del comprador.
const codigoDe = (error: unknown): string => {
  if (error instanceof ErrorMercadoPago) return error.code;
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : "desconocido";
};

async function actualizarPago(
  numero: string,
  orderId: string,
  estado: string,
  montoCop: number | null,
): Promise<ResultadoPagoMp> {
  const { data, error } = await crearClienteServidor().rpc("actualizar_pago_mp", {
    p_numero: numero,
    p_mp_order_id: orderId,
    p_mp_estado: estado,
    p_monto_cop: montoCop,
  });
  if (error) throw error;
  return data as ResultadoPagoMp;
}

export type SincronizacionPago = {
  /** false si falló algo que vale la pena reintentar (red, Mercado Pago, base de datos). */
  ok: boolean;
  /** Lo que devolvió actualizar_pago_mp; null si no hubo nada que aplicar. */
  resultado: ResultadoPagoMp | null;
};

/**
 * Nunca lanza. ok es false solo ante fallos transitorios; un pedido sin order o
 * una order que no corresponde al pedido son ok: reintentar no los arregla.
 */
export async function sincronizarPagoMp(numero: string): Promise<SincronizacionPago> {
  try {
    const { data, error } = await crearClienteServidor()
      .from("pedidos")
      .select("mp_order_id")
      .eq("numero", numero)
      .maybeSingle();
    if (error) throw error;
    const orderId = (data as { mp_order_id: string | null } | null)?.mp_order_id;
    if (!orderId) return { ok: true, resultado: null };

    const order = await consultarOrder(orderId);
    // Una order de otro pedido nunca se aplica: solo se registra el número.
    if (order.numero !== numero) {
      console.error("pagos: la order no corresponde al pedido", numero);
      return { ok: true, resultado: null };
    }

    const resultado = await actualizarPago(numero, orderId, order.estado, order.montoCop);
    if (resultado !== "reembolsar_monto" && resultado !== "reembolsar_tarde") {
      return { ok: true, resultado };
    }

    // Cobró algo que no se puede atender: se devuelve. Si falla, el siguiente
    // sincronizar lo reintenta y la llave fija del reembolso evita devolver dos veces.
    try {
      await reembolsarOrder(orderId);
      return { ok: true, resultado: await actualizarPago(numero, orderId, "reembolsada", null) };
    } catch (e) {
      console.error("pagos: no se pudo reembolsar", numero, codigoDe(e));
      // No es ok: quien llama debe reintentar (el webhook responde 500).
      return { ok: false, resultado };
    }
  } catch (e) {
    console.error("pagos: no se pudo sincronizar", numero, codigoDe(e));
    return { ok: false, resultado: null };
  }
}

/**
 * Efectos de un resultado, después de responder. Los de 'pagado' corren una sola
 * vez: la función de la base solo devuelve 'pagado' en la transición.
 */
export function programarEfectosPago(numero: string, resultado: ResultadoPagoMp | null): void {
  if (resultado === "pagado") {
    after(async () => {
      // Cada uno es independiente y ninguno lanza; allSettled es solo por seguridad.
      await Promise.allSettled([
        correoDeEstadoPedido(numero, "pagado", null),
        correoAvisoPedidoAqua(numero),
        enviarPagadoARibi(numero),
      ]);
    });
  } else if (resultado === "reembolsado") {
    // Aviso a Aqua: el dinero ya volvió al cliente y no hay nada que despachar.
    after(() => correoAvisoReembolso(numero));
  }
}
