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
 * El claim amr dice cómo se inició la sesión. Llega como lista de objetos
 * ({ method }) o de textos; cualquier otra cosa se toma como "sin contraseña".
 */
export function ingresoConContrasena(amr: unknown): boolean {
  return (
    Array.isArray(amr) &&
    amr.some((m) => m === "password" || (m as { method?: unknown } | null)?.method === "password")
  );
}

// getClaims verifica la firma del token antes de entregar sus datos.
export async function sesionConContrasena(
  supabase: Awaited<ReturnType<typeof crearClienteSesion>>,
): Promise<boolean> {
  const { data } = await supabase.auth.getClaims();
  return ingresoConContrasena(data?.claims.amr);
}

/** La misma comprobación que protege el panel, sin redirigir. */
export async function esSesionDeAdmin(
  usuario: Parameters<typeof esAdmin>[0],
): Promise<boolean> {
  return esAdmin(usuario) && sesionConContrasena(await crearClienteSesion());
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
  if (!(await sesionConContrasena(supabase))) redirect("/admin/ingresar");
  return user;
});
