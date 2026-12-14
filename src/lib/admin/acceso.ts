import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
// Import relativo para poder probar esAdmin con vitest (no resuelve alias).
import { crearClienteSesion } from "../supabase/sesion";
import {
  COOKIE_ACTIVIDAD,
  OPCIONES_COOKIE_ACTIVIDAD,
  leerActividad,
  momentoDeIngreso,
  sesionVencida,
} from "./vencimiento";

/**
 * El rol solo se toma de app_metadata, que únicamente escribe el servidor.
 * user_metadata lo puede cambiar el propio usuario y no sirve para autorizar.
 */
export function esAdmin(
  usuario: { app_metadata?: Record<string, unknown> } | null | undefined,
): boolean {
  return usuario?.app_metadata?.rol === "admin";
}

/**
 * El claim amr dice cómo se inició la sesión. Llega como lista de objetos
 * ({ method }) o de textos; cualquier otra cosa se toma como "sin contraseña".
 */
export function ingresoConContrasena(amr: unknown): boolean {
  return (
    Array.isArray(amr) &&
    amr.some((m) => m === "password" || (m as { method?: unknown } | null)?.method === "password")
  );
}

/** Estado de la sesión de una administradora para entrar al panel. */
export async function estadoSesionPanel(
  supabase: Awaited<ReturnType<typeof crearClienteSesion>>,
): Promise<"sin_contrasena" | "vencida" | "vigente"> {
  // getClaims verifica la firma del token antes de entregar sus datos.
  const { data } = await supabase.auth.getClaims();
  const amr = data?.claims.amr;
  if (!ingresoConContrasena(amr)) return "sin_contrasena";
  const vencida = sesionVencida({
    ahora: Date.now(),
    ultimaActividad: leerActividad((await cookies()).get(COOKIE_ACTIVIDAD)?.value),
    ingreso: momentoDeIngreso(amr),
  });
  return vencida ? "vencida" : "vigente";
}

async function cerrarSesionVencida(
  supabase: Awaited<ReturnType<typeof crearClienteSesion>>,
): Promise<never> {
  const almacen = await cookies();
  try {
    almacen.set(COOKIE_ACTIVIDAD, "", { ...OPCIONES_COOKIE_ACTIVIDAD, maxAge: 0 });
  } catch {
    // Renderizando una página no se pueden escribir cookies: se cierra en la ruta.
    redirect("/admin/sesion-vencida");
  }
  // "local": cierra esta sesión, no la de otros equipos.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/admin/ingresar?motivo=sesion_vencida");
}

/**
 * Exige una sesión de administradora. Toda página y Server Action del panel la
 * llama antes de usar el cliente de servidor. cache() evita repetir la consulta
 * dentro de una misma petición.
 */
export const requerirAdmin = cache(async () => {
  const supabase = await crearClienteSesion();
  // getUser valida el token contra el servidor de Supabase; getSession no.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/admin/ingresar");
  // No se cierra la sesión: puede ser un cliente con su cuenta abierta.
  if (!esAdmin(user)) redirect("/admin/ingresar?error=sin_acceso");
  // El código por correo de /ingresar sirve para /cuenta, no para el panel.
  const estado = await estadoSesionPanel(supabase);
  if (estado === "sin_contrasena") redirect("/admin/ingresar");
  if (estado === "vencida") await cerrarSesionVencida(supabase);
  return user;
});
