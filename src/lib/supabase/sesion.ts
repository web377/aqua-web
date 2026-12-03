import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { OPCIONES_COOKIE_SESION } from "./cookies-sesion";

// Cliente de Supabase atado a la sesión de la petición actual (llave
// publicable). Sirve para autenticar; los datos del panel se leen con
// crearClienteServidor() después de comprobar el rol. No existe cliente de
// Supabase para el navegador.
export async function crearClienteSesion() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url) {
    throw new Error("Falta la variable de entorno NEXT_PUBLIC_SUPABASE_URL.");
  }
  if (!llave) {
    throw new Error(
      "Falta la variable de entorno NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }
  // Supabase Auth compara el vencimiento de la sesión con Date.now(). Leer las
  // cookies no basta para Next 16: connection() deja todo lo que sigue para la
  // petición real. Aquí cubre requerirAdmin (layout, páginas y acciones) y la
  // página de ingreso.
  await connection();
  const almacen = await cookies();
  return createServerClient(url, llave, {
    cookieOptions: OPCIONES_COOKIE_SESION,
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (nuevas) => {
        try {
          for (const { name, value, options } of nuevas) {
            almacen.set(name, value, options);
          }
        } catch {
          // Al renderizar un Server Component no se pueden escribir cookies:
          // el refresco de la sesión lo hace src/proxy.ts. En Server Actions
          // sí se escriben.
        }
      },
    },
  });
}
