import { timingSafeEqual } from "node:crypto";
import { esNumeroDePedido } from "@/lib/admin/estado-pedido";
import { estadoPublicoDePago } from "@/lib/pagos/estado-publico";
import { programarEfectosPago, sincronizarPagoMp } from "@/lib/pagos/sincronizar";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Nunca se cachea: depende del estado del pago en este momento.
const SIN_CACHE = { "Cache-Control": "no-store" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const noEncontrado = () => Response.json({ error: "no_encontrado" }, { status: 404, headers: SIN_CACHE });

type Fila = {
  estado: string;
  mp_order_id: string | null;
  cancelado_motivo: string | null;
  clave_idempotencia: string | null;
};

async function leer(numero: string): Promise<Fila | null> {
  const { data, error } = await crearClienteServidor()
    .from("pedidos")
    .select("estado, mp_order_id, cancelado_motivo, clave_idempotencia")
    .eq("numero", numero)
    .maybeSingle();
  if (error) throw error;
  return data as Fila | null;
}

// Pantalla de espera del pago: el comprador llega con el número y la clave que
// viajan en la URL de retorno. Sin la clave correcta no se revela nada (404
// genérico, igual que si el pedido no existiera).
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const numero = (params.get("pedido") ?? "").trim().toUpperCase();
  const clave = (params.get("c") ?? "").trim().toLowerCase();
  if (!esNumeroDePedido(numero) || !UUID.test(clave)) return noEncontrado();

  try {
    let pedido = await leer(numero);
    // Misma longitud siempre (36): timingSafeEqual no lanza y el tiempo no depende del contenido.
    const guardada = pedido?.clave_idempotencia?.toLowerCase() ?? "";
    if (
      !pedido ||
      guardada.length !== clave.length ||
      !timingSafeEqual(Buffer.from(guardada), Buffer.from(clave))
    ) {
      return noEncontrado();
    }

    if (pedido.estado === "pendiente_pago" && pedido.mp_order_id) {
      const { resultado } = await sincronizarPagoMp(numero);
      programarEfectosPago(numero, resultado);
      pedido = (await leer(numero)) ?? pedido;
    }

    return Response.json(
      { estado: estadoPublicoDePago(pedido.estado, pedido.cancelado_motivo) },
      { headers: SIN_CACHE },
    );
  } catch {
    // Sin detalle: el número no debe ir a los logs junto con un error ajeno.
    console.error("pagos/estado: error al consultar el pedido");
    return Response.json({ error: "no_se_pudo_consultar" }, { status: 500, headers: SIN_CACHE });
  }
}
