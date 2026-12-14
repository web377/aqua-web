"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { esAdmin, requerirAdmin } from "@/lib/admin/acceso";
import { resultadoDeIngreso, type ResultadoIngreso } from "@/lib/admin/ingreso";
import { COOKIE_ACTIVIDAD, OPCIONES_COOKIE_ACTIVIDAD } from "@/lib/admin/vencimiento";
import { crearClienteSesion } from "@/lib/supabase/sesion";

// El estado no lleva el correo: vuelve como argumento en el siguiente intento y
// en desarrollo Next imprime los argumentos de las acciones en la terminal.
export type EstadoIngreso = { error?: string; fallo?: boolean };

// Cualquier fallo de credenciales muestra el mismo mensaje, para no revelar si
// el correo existe.
const CREDENCIALES = "Correo o contraseña incorrectos.";

const ERRORES = {
  verificacion: "No pudimos verificar el ingreso. Intenta de nuevo.",
  credenciales: CREDENCIALES,
  sin_acceso: "Esta cuenta no tiene acceso al panel.",
};

// El token de Turnstile es de un solo uso: no se comprueba aquí, lo verifica
// Supabase Auth con su protección CAPTCHA.
async function autenticar(
  email: string,
  password: string,
  captchaToken: string,
): Promise<ResultadoIngreso> {
  const supabase = await crearClienteSesion();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken },
  });
  const resultado = resultadoDeIngreso({
    codigoError: error ? (error.code ?? "") : undefined,
    hayUsuario: Boolean(data.user),
    esAdmin: esAdmin(data.user),
  });
  if (resultado === "sin_acceso") await supabase.auth.signOut();
  return resultado;
}

// El correo y la contraseña nunca se registran en logs.
export async function ingresar(
  _anterior: EstadoIngreso,
  datos: FormData,
): Promise<EstadoIngreso> {
  const email = String(datos.get("email") ?? "").trim();
  const password = String(datos.get("password") ?? "");
  if (!email || !password) return { error: CREDENCIALES, fallo: true };

  try {
    const resultado = await autenticar(
      email,
      password,
      String(datos.get("turnstileToken") ?? ""),
    );
    if (resultado !== "ok") return { error: ERRORES[resultado], fallo: true };
  } catch {
    return { error: CREDENCIALES, fallo: true };
  }
  // La actividad del panel empieza a contar desde el ingreso.
  (await cookies()).set(COOKIE_ACTIVIDAD, String(Date.now()), OPCIONES_COOKIE_ACTIVIDAD);
  // Fuera del try: redirect() funciona lanzando una excepción.
  redirect("/admin");
}

/** La llama el panel mientras alguien escribe (ver ActividadPanel). */
export async function renovarActividad() {
  // Primero la sesión: si ya venció, la cierra y no se renueva nada.
  await requerirAdmin();
  (await cookies()).set(COOKIE_ACTIVIDAD, String(Date.now()), OPCIONES_COOKIE_ACTIVIDAD);
}

// Cierra solo la sesión de quien la pide; no necesita comprobar el rol.
export async function cerrarSesion() {
  const supabase = await crearClienteSesion();
  await supabase.auth.signOut();
  (await cookies()).set(COOKIE_ACTIVIDAD, "", { ...OPCIONES_COOKIE_ACTIVIDAD, maxAge: 0 });
  redirect("/admin/ingresar");
}
