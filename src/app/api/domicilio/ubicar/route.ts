import { geocodificarEnVillavicencio } from "@/lib/domicilio/geocodificar";
import { verificarTurnstile } from "@/lib/pedidos/turnstile";

// Nunca se cachea: depende del cuerpo enviado.
const SIN_CACHE = { "Cache-Control": "no-store" };

function responder(cuerpo: object, status: number) {
  return Response.json(cuerpo, { status, headers: SIN_CACHE });
}

// Recibe { direccion, turnstileToken } y devuelve solo { lat, lng }. Es POST para
// que la dirección vaya en el cuerpo. Lleva Turnstile, como las demás rutas
// públicas que reciben formularios, porque cada consulta a Google se cobra.
export async function POST(request: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return responder({ error: "datos_invalidos" }, 400);
  }

  const c = (typeof cuerpo === "object" && cuerpo !== null ? cuerpo : {}) as {
    direccion?: unknown;
    turnstileToken?: unknown;
  };
  const direccion = typeof c.direccion === "string" ? c.direccion.trim() : "";
  const token = typeof c.turnstileToken === "string" ? c.turnstileToken.trim() : "";
  if (direccion.length < 5 || direccion.length > 200 || !token || token.length > 2048) {
    return responder({ error: "datos_invalidos" }, 400);
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  if (!(await verificarTurnstile(token, ip))) {
    return responder({ error: "verificacion_fallida" }, 403);
  }

  try {
    const punto = await geocodificarEnVillavicencio(direccion);
    return punto ? responder(punto, 200) : responder({ error: "no_encontrada" }, 404);
  } catch (error) {
    // El mensaje es un código propio (estado de Google o HTTP), sin la consulta.
    const codigo = error instanceof Error && /^[A-Za-z_0-9]+$/.test(error.message)
      ? error.message
      : "sin_codigo";
    console.error("ubicar: fallo al geocodificar", codigo);
    return responder({ error: "no_se_pudo_ubicar" }, 502);
  }
}
