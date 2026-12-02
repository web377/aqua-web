import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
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
