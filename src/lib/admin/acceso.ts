import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
// Import relativo para poder probar esAdmin con vitest (no resuelve alias).
import { crearClienteSesion } from "../supabase/sesion";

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
  if (!esAdmin(user)) {
    await supabase.auth.signOut();
    redirect("/admin/ingresar?error=sin_acceso");
  }
  return user;
});
