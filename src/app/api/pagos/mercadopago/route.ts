import { verificarFirmaWebhook } from "@/lib/pagos/mercadopago/firma";
import { programarEfectosPago, sincronizarPagoMp } from "@/lib/pagos/sincronizar";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Nunca se cachea: cada aviso es único.
const SIN_CACHE = { "Cache-Control": "no-store" };
const MAXIMO_CUERPO = 16 * 1024;
const ID_ORDER = /^[A-Za-z0-9_-]{1,64}$/;
// Mercado Pago anuncia "order" (la documentación también muestra "orders").
const TIPO_ORDER = /^orders?(\.|$)/i;

const responder = (cuerpo: object, status: number) =>
  Response.json(cuerpo, { status, headers: SIN_CACHE });

/** Solo type y data.id, y solo si no vinieron en la URL. Nada más del cuerpo se usa. */
async function leerCuerpo(request: Request): Promise<{ type?: string; dataId?: string }> {
  const largo = Number(request.headers.get("content-length") ?? 0);
  if (largo > MAXIMO_CUERPO) return {};
  try {
    const texto = await request.text();
    if (texto.length > MAXIMO_CUERPO) return {};
    const cuerpo = JSON.parse(texto) as { type?: unknown; data?: { id?: unknown } } | null;
    const id = cuerpo?.data?.id;
    return {
      type: typeof cuerpo?.type === "string" ? cuerpo.type : undefined,
      dataId: typeof id === "string" || typeof id === "number" ? String(id) : undefined,
    };
  } catch {
    return {};
  }
}

// Webhook de Mercado Pago. El aviso solo dice "algo cambió en esta order": el
// estado real se le consulta a Mercado Pago (sincronizarPagoMp). Nunca se
// registra el cuerpo, correos ni los encabezados completos.
export async function POST(request: Request) {
  const params = new URL(request.url).searchParams;
  let dataId = params.get("data.id")?.trim() || undefined;
  let type = params.get("type")?.trim() || undefined;
  if (!dataId || !type) {
    const cuerpo = await leerCuerpo(request);
    dataId ??= cuerpo.dataId?.trim() || undefined;
    type ??= cuerpo.type?.trim() || undefined;
  }

  const idDeSolicitud = request.headers.get("x-request-id") ?? "";
  const firma = verificarFirmaWebhook({
    xSignature: request.headers.get("x-signature"),
    xRequestId: idDeSolicitud,
    dataId,
  });
  if (!firma.valida) {
    // Solo el motivo y el id de la solicitud, que no es un dato personal.
    const id = /^[\w-]{1,64}$/.test(idDeSolicitud) ? idDeSolicitud : "-";
    console.warn("pagos/webhook: firma inválida", firma.motivo, id);
    return responder({ error: "firma_invalida" }, 401);
  }

  if (!type || !TIPO_ORDER.test(type)) return responder({ ignorado: true }, 200);
  if (!dataId || !ID_ORDER.test(dataId)) {
    console.warn("pagos/webhook: id con formato inválido");
    return responder({ ignorado: true }, 200);
  }

  let numero: string | undefined;
  try {
    // El id se prueba tal cual y en mayúsculas: la firma puede haberse hecho con
    // el id en minúsculas, pero la order se guardó como la devolvió Mercado Pago.
    const { data, error } = await crearClienteServidor()
      .from("pedidos")
      .select("numero")
      .in("mp_order_id", [dataId, dataId.toUpperCase()])
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    numero = (data as { numero: string } | null)?.numero;
  } catch {
    console.error("pagos/webhook: error de base de datos al buscar el pedido");
    return responder({ error: "no_se_pudo_procesar" }, 500);
  }
  if (!numero) {
    // Puede ser la notificación de prueba del panel de Mercado Pago.
    console.info("pagos/webhook: order desconocida", dataId);
    return responder({ ignorado: true }, 200);
  }

  const { ok, resultado } = await sincronizarPagoMp(numero);
  programarEfectosPago(numero, resultado);
  // 500 para que Mercado Pago reintente; sincronizar es idempotente.
  return ok ? responder({ ok: true }, 200) : responder({ error: "no_se_pudo_procesar" }, 500);
}
