import { verificarTurnstile } from "@/lib/pedidos/turnstile";
import {
  COLUMNAS_CONSULTA,
  ORDEN_CAMPOS_CONSULTA,
  resumirPedido,
  validarConsulta,
  type PedidoConsultado,
} from "@/lib/pedidos/consulta";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Nunca se cachea: la respuesta trae los datos de un pedido.
const SIN_CACHE = { "Cache-Control": "no-store" };

function responder(cuerpo: object, status: number) {
  return Response.json(cuerpo, { status, headers: SIN_CACHE });
}

// Consulta un pedido por número y correo. Es POST para que los datos vayan en el
// cuerpo. No se registran: en logs solo va el código del error.
export async function POST(request: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return responder({ error: "datos_invalidos", campo: "cuerpo" }, 400);
  }

  const entrada = validarConsulta(cuerpo);
  if ("errores" in entrada) {
    const campo = ORDEN_CAMPOS_CONSULTA.find((c) => entrada.errores[c]);
    return responder({ error: "datos_invalidos", campo }, 400);
  }
  const { numero, email, turnstileToken } = entrada.datos;

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  if (!(await verificarTurnstile(turnstileToken, ip))) {
    return responder({ error: "verificacion_fallida" }, 403);
  }

  try {
    const { data, error } = await crearClienteServidor()
      .from("pedidos")
      .select(COLUMNAS_CONSULTA)
      .eq("numero", numero)
      .maybeSingle();
    if (error) {
      console.error("consulta_pedido: error de base de datos", error.code ?? "sin_codigo");
      return responder({ error: "no_se_pudo_consultar" }, 500);
    }
    const pedido = resumirPedido(
      numero,
      email,
      data as unknown as PedidoConsultado | null,
      new Date(),
    );
    return pedido
      ? responder({ pedido }, 200)
      : responder({ error: "no_encontrado" }, 404);
  } catch {
    console.error("consulta_pedido: fallo al consultar");
    return responder({ error: "no_se_pudo_consultar" }, 500);
  }
}
