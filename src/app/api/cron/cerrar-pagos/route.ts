import { pagosActivos } from "@/lib/pagos/mercadopago/config";
import { cancelarOrder } from "@/lib/pagos/mercadopago/cliente";
import {
  programarEfectosPago,
  sincronizarPagoMp,
  type SincronizacionPago,
} from "@/lib/pagos/sincronizar";
import { autorizadoCron } from "@/lib/precios/cron";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const MAXIMO_POR_CORRIDA = 50;

// Cierra los pagos de Mercado Pago que quedaron a medias. La respuesta solo
// lleva cifras: ni números de pedido ni datos personales.
export async function GET(request: Request) {
  if (!autorizadoCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "NO_AUTORIZADO" }, { status: 401 });
  }
  if (!pagosActivos(process.env)) return Response.json({ omitido: true });

  const cuenta = { revisados: 0, pagados: 0, cancelados: 0, reembolsados: 0, errores: 0 };
  const registrar = (r: SincronizacionPago) => {
    if (!r.ok) cuenta.errores++;
    if (r.resultado === "pagado") cuenta.pagados++;
    else if (r.resultado === "cancelado") cuenta.cancelados++;
    else if (r.resultado === "reembolsado") cuenta.reembolsados++;
  };
  const bd = crearClienteServidor();

  // a) Orders 'creada' con el plazo cumplido (nunca se inició un pago): puede que
  // ya estén pagadas o rechazadas; si siguen 'creada' se anula la order y se
  // vuelve a sincronizar, para que la RPC las cancele con el motivo que
  // corresponda. Se mira mp_estado y no el resultado, porque 'en_espera' también
  // lo devuelve un pago en proceso, que nunca se anula.
  const { data: vencidos, error: errorVencidos } = await bd
    .from("pedidos")
    .select("numero, mp_order_id")
    .eq("estado", "pendiente_pago")
    .eq("mp_estado", "creada")
    .not("mp_order_id", "is", null)
    .lt("vence_en", new Date().toISOString())
    .order("vence_en", { ascending: true })
    .limit(MAXIMO_POR_CORRIDA);
  if (errorVencidos) cuenta.errores++;
  for (const { numero, mp_order_id: orderId } of (vencidos ?? []) as {
    numero: string;
    mp_order_id: string;
  }[]) {
    cuenta.revisados++;
    const primera = await sincronizarPagoMp(numero);
    programarEfectosPago(numero, primera.resultado);
    if (!primera.ok || primera.resultado !== "en_espera") {
      registrar(primera);
      continue;
    }
    const { data: actual, error: errorActual } = await bd
      .from("pedidos")
      .select("estado, mp_estado")
      .eq("numero", numero)
      .maybeSingle();
    const fila = actual as { estado: string; mp_estado: string | null } | null;
    if (errorActual || !fila) {
      cuenta.errores++;
      continue;
    }
    // Ya no es una order sin pago iniciada (p. ej. empezó a pagar): no se anula.
    if (fila.estado !== "pendiente_pago" || fila.mp_estado !== "creada") {
      registrar(primera);
      continue;
    }
    try {
      await cancelarOrder(orderId);
    } catch {
      // Order ya vencida o que Mercado Pago no deja cancelar: igual se vuelve a sincronizar.
    }
    const segunda = await sincronizarPagoMp(numero);
    programarEfectosPago(numero, segunda.resultado);
    registrar(segunda);
  }

  // b) Pagos en proceso: esperan el veredicto de Mercado Pago, sin plazo propio.
  // Solo se sincronizan; nunca se anulan. Los más viejos primero.
  const { data: enProceso, error: errorEnProceso } = await bd
    .from("pedidos")
    .select("numero")
    .eq("estado", "pendiente_pago")
    .eq("mp_estado", "en_proceso")
    .order("mp_creada_en", { ascending: true })
    .limit(MAXIMO_POR_CORRIDA);
  if (errorEnProceso) cuenta.errores++;
  for (const { numero } of (enProceso ?? []) as { numero: string }[]) {
    cuenta.revisados++;
    const r = await sincronizarPagoMp(numero);
    programarEfectosPago(numero, r.resultado);
    registrar(r);
  }

  // c) Cancelados que Mercado Pago cobró: el reembolso pendiente se reintenta.
  const { data: porReembolsar, error: errorReembolsos } = await bd
    .from("pedidos")
    .select("numero")
    .eq("estado", "cancelado")
    .eq("mp_estado", "aprobada")
    .order("actualizado_en", { ascending: true })
    .limit(MAXIMO_POR_CORRIDA);
  if (errorReembolsos) cuenta.errores++;
  for (const { numero } of (porReembolsar ?? []) as { numero: string }[]) {
    cuenta.revisados++;
    const r = await sincronizarPagoMp(numero);
    programarEfectosPago(numero, r.resultado);
    registrar(r);
  }

  return Response.json(cuenta);
}
