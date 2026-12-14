// Next.js 16 llama "proxy" a lo que antes era middleware (middleware.ts está
// obsoleto). Solo refresca la sesión del panel y de las cuentas: no autoriza
// (eso lo hacen requerirAdmin y requerirCliente en cada página y acción).
// También anota la actividad del panel: las páginas no pueden escribir cookies.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  COOKIE_ACTIVIDAD,
  OPCIONES_COOKIE_ACTIVIDAD,
  leerActividad,
  momentoDeIngreso,
  sesionVencida,
} from "@/lib/admin/vencimiento";
import { OPCIONES_COOKIE_SESION } from "@/lib/supabase/cookies-sesion";

export async function proxy(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !llave) return respuesta;

  const supabase = createServerClient(url, llave, {
    cookieOptions: OPCIONES_COOKIE_SESION,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (nuevas, cabeceras) => {
        // La sesión renovada va a la petición (para este renderizado) y a la
        // respuesta (para el navegador).
        for (const { name, value } of nuevas) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of nuevas) {
          respuesta.cookies.set(name, value, options);
        }
        for (const [clave, valor] of Object.entries(cabeceras ?? {})) {
          respuesta.headers.set(clave, valor);
        }
      },
    },
  });

  // Leer los claims renueva el token si está por vencer.
  const { data } = await supabase.auth.getClaims();

  if (request.nextUrl.pathname.startsWith("/admin")) {
    const ahora = Date.now();
    const vencida = sesionVencida({
      ahora,
      ultimaActividad: leerActividad(request.cookies.get(COOKIE_ACTIVIDAD)?.value),
      ingreso: momentoDeIngreso(data?.claims.amr),
    });
    // Una sesión vencida no se revive: la cierra requerirAdmin.
    if (!vencida) {
      respuesta.cookies.set(COOKIE_ACTIVIDAD, String(ahora), OPCIONES_COOKIE_ACTIVIDAD);
    }
  }
  return respuesta;
}

export const config = { matcher: ["/admin/:path*", "/cuenta/:path*", "/ingresar"] };
