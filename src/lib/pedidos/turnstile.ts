import "server-only";

const URL_VERIFICACION =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

// Falla cerrado: sin llave, con error de red o con cualquier respuesta que no
// sea un éxito explícito, devuelve false y el pedido no se crea.
export async function verificarTurnstile(
  token: string,
  ip: string | null,
): Promise<boolean> {
  const secreto = process.env.TURNSTILE_SECRET_KEY;
  if (!secreto) return false;

  const cuerpo = new URLSearchParams({ secret: secreto, response: token });
  if (ip) cuerpo.set("remoteip", ip);

  try {
    const respuesta = await fetch(URL_VERIFICACION, {
      method: "POST",
      body: cuerpo,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!respuesta.ok) return false;
    const datos: unknown = await respuesta.json();
    return (
      typeof datos === "object" &&
      datos !== null &&
      (datos as { success?: unknown }).success === true
    );
  } catch {
    return false;
  }
}
