import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { clienteDeSesion } from "@/lib/cuenta/acceso";
import { leerDatosCliente, leerDirecciones } from "@/lib/cuenta/datos";

// Lo que el checkout precarga cuando hay sesión. Se pide desde el navegador para
// que la página siga prerenderizada. Nunca se cachea y no recibe parámetros: el
// usuario sale de la sesión.
const SIN_CACHE = { "Cache-Control": "private, no-store" };

export async function GET() {
  // Fuera del try: así el build no prerenderiza la respuesta de un invitado.
  await connection();
  try {
    const usuario = await clienteDeSesion();
    if (!usuario) return Response.json({ cuenta: null }, { headers: SIN_CACHE });
    const [cliente, direcciones] = await Promise.all([
      leerDatosCliente(usuario.id),
      leerDirecciones(usuario.id),
    ]);
    return Response.json(
      { cuenta: { email: usuario.email ?? "", cliente, direcciones } },
      { headers: SIN_CACHE },
    );
  } catch (error) {
    unstable_rethrow(error);
    // Sin precarga el checkout funciona igual: no se le muestra error.
    console.error("checkout: no se pudo leer la cuenta");
    return Response.json({ cuenta: null }, { headers: SIN_CACHE });
  }
}
