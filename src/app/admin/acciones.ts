"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/admin/acceso";
import { intentarIngreso, type ResultadoCredenciales } from "@/lib/admin/ingreso";
import { verificarTurnstile } from "@/lib/pedidos/turnstile";
import { crearClienteSesion } from "@/lib/supabase/sesion";

// El estado no lleva el correo: vuelve como argumento en el siguiente intento y
// en desarrollo Next imprime los argumentos de las acciones en la terminal.
export type EstadoIngreso = { error?: string; fallo?: boolean };

// Cualquier fallo muestra el mismo mensaje, para no revelar si el correo existe.
const CREDENCIALES = "Correo o contraseña incorrectos.";

const ERRORES = {
  verificacion: "No pudimos verificar el ingreso. Intenta de nuevo.",
  credenciales: CREDENCIALES,
  sin_acceso: "Esta cuenta no tiene acceso al panel.",
};

async function autenticar(
  email: string,
  password: string,
): Promise<ResultadoCredenciales> {
  const supabase = await crearClienteSesion();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.user) return "credenciales";
  if (!esAdmin(data.user)) {
    await supabase.auth.signOut();
    return "sin_acceso";
  }
  return "ok";
}

// El correo y la contraseña nunca se registran en logs.
export async function ingresar(
  _anterior: EstadoIngreso,
  datos: FormData,
): Promise<EstadoIngreso> {
  const email = String(datos.get("email") ?? "").trim();
  const password = String(datos.get("password") ?? "");
  if (!email || !password) return { error: CREDENCIALES, fallo: true };

  const ip =
    (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || null;

  try {
    const resultado = await intentarIngreso(
      { token: String(datos.get("turnstileToken") ?? ""), ip },
      {
        verificar: verificarTurnstile,
        autenticar: () => autenticar(email, password),
      },
    );
    if (resultado !== "ok") return { error: ERRORES[resultado], fallo: true };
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
