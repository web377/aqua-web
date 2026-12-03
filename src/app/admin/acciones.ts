"use server";

import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/admin/acceso";
import { crearClienteSesion } from "@/lib/supabase/sesion";

// El estado no lleva el correo: vuelve como argumento en el siguiente intento y
// en desarrollo Next imprime los argumentos de las acciones en la terminal.
export type EstadoIngreso = { error?: string; fallo?: boolean };

// Cualquier fallo muestra el mismo mensaje, para no revelar si el correo existe.
const CREDENCIALES = "Correo o contraseña incorrectos.";

// El correo y la contraseña nunca se registran en logs.
export async function ingresar(
  _anterior: EstadoIngreso,
  datos: FormData,
): Promise<EstadoIngreso> {
  const email = String(datos.get("email") ?? "").trim();
  const password = String(datos.get("password") ?? "");
  if (!email || !password) return { error: CREDENCIALES, fallo: true };

  try {
    const supabase = await crearClienteSesion();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.user) return { error: CREDENCIALES, fallo: true };
    if (!esAdmin(data.user)) {
      await supabase.auth.signOut();
      return { error: "Esta cuenta no tiene acceso al panel.", fallo: true };
    }
  } catch {
    return { error: CREDENCIALES, fallo: true };
  }
  // Fuera del try: redirect() funciona lanzando una excepción.
  redirect("/admin");
}

// Cierra solo la sesión de quien la pide; no necesita comprobar el rol.
export async function cerrarSesion() {
  const supabase = await crearClienteSesion();
  await supabase.auth.signOut();
  redirect("/admin/ingresar");
}
