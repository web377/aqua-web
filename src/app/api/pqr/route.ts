import { after } from "next/server";
import { correosPqrRecibida } from "@/lib/correo/eventos";
import { verificarTurnstile } from "@/lib/pedidos/turnstile";
import {
  ORDEN_CAMPOS_PQR,
  TIPOS_PQR,
  validarCamposPqr,
} from "@/lib/pqr/validar-entrada";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Nunca se cachea: guarda lo que llega en el cuerpo.
const SIN_CACHE = { "Cache-Control": "no-store" };

function responder(cuerpo: object, status: number) {
  return Response.json(cuerpo, { status, headers: SIN_CACHE });
}

// Radica una PQR. No se registran datos personales ni el cuerpo: en logs solo va
// el código del error.
export async function POST(request: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return responder({ error: "datos_invalidos", campo: "cuerpo" }, 400);
  }

  const entrada = validarCamposPqr(cuerpo);
  if ("errores" in entrada) {
    const campo = ORDEN_CAMPOS_PQR.find((c) => entrada.errores[c]);
    return responder({ error: "datos_invalidos", campo }, 400);
  }
  const d = entrada.datos;

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  if (!(await verificarTurnstile(d.turnstileToken, ip))) {
    return responder({ error: "verificacion_fallida" }, 403);
  }

  let radicado: string;
  try {
    const { data, error } = await crearClienteServidor()
      .from("pqr")
      .insert({
        tipo: d.tipo,
        nombre: d.nombre,
        tipo_documento: d.tipoDocumento,
        numero_documento: d.numeroDocumento,
        email: d.email,
        telefono: d.telefono,
        numero_pedido: d.numeroPedido,
        mensaje: d.mensaje,
        autorizacion_datos_en: new Date().toISOString(),
      })
      .select("radicado")
      .single();
    if (error || !data) {
      console.error("pqr: error de base de datos", error?.code ?? "sin_codigo");
      return responder({ error: "no_se_pudo_crear" }, 500);
    }
    radicado = data.radicado as string;
  } catch {
    console.error("pqr: fallo al guardar");
    return responder({ error: "no_se_pudo_crear" }, 500);
  }

  // Después de responder: quien escribe no espera al servidor de correo.
  after(() =>
    correosPqrRecibida({ radicado, tipo: TIPOS_PQR[d.tipo], email: d.email }),
  );

  return responder({ radicado }, 201);
}
