import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { esAdmin } from "@/lib/admin/acceso";
import { crearClienteSesion } from "@/lib/supabase/sesion";

export const usuarioDeSesion = cache(async () => {
  const supabase = await crearClienteSesion();
  // getUser valida el token contra el servidor de Supabase; getSession no.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/**
 * Exige sesión. Toda página y Server Action de /cuenta la llama antes de usar el
 * cliente de servidor, y filtra siempre por el usuario que devuelve.
 */
export async function requerirCliente() {
  const usuario = await usuarioDeSesion();
  if (!usuario) redirect("/ingresar");
  return usuario;
}

/**
 * El usuario de la sesión cuando es un cliente. Un administrador no se trata como
 * cliente en la tienda, haya entrado con contraseña o con código.
 */
export async function clienteDeSesion() {
  const usuario = await usuarioDeSesion();
  if (!usuario || esAdmin(usuario)) return null;
  return usuario;
}

/** Para el checkout: si la sesión no se puede comprobar, se compra como invitado. */
export async function idDeSesion(): Promise<string | null> {
  try {
    return (await clienteDeSesion())?.id ?? null;
  } catch (error) {
    unstable_rethrow(error);
    console.error("cuenta: no se pudo comprobar la sesión");
    return null;
  }
}
