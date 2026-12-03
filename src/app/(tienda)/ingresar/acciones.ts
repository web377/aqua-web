"use server";

import { redirect } from "next/navigation";
import { CODIGO, resultadoDeEnvio, type ResultadoEnvio } from "@/lib/cuenta/ingreso";
import { EMAIL } from "@/lib/pedidos/validar-entrada";
import { crearClienteSesion } from "@/lib/supabase/sesion";

// El correo y el código llegan en FormData (Next no imprime su contenido en la
// terminal), nunca se devuelven en la respuesta y no se registran en logs.

function leerCorreo(datos: FormData): string | null {
  const email = String(datos.get("email") ?? "").trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

export async function pedirCodigo(
  datos: FormData,
): Promise<ResultadoEnvio | "correo_invalido"> {
  const email = leerCorreo(datos);
  if (!email) return "correo_invalido";

  try {
    const supabase = await crearClienteSesion();
    // El token de Turnstile es de un solo uso: lo verifica Supabase Auth con su
    // protección CAPTCHA. Si el correo no tiene cuenta, se crea.
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { captchaToken: String(datos.get("turnstileToken") ?? "") },
    });
    if (error) console.error("ingreso: envío de código", error.code ?? error.status);
    return resultadoDeEnvio(error);
  } catch {
    console.error("ingreso: fallo al enviar el código");
    return "fallo";
  }
}

/** Con el código correcto redirige a la cuenta; si no, devuelve false. */
export async function verificarCodigo(datos: FormData): Promise<false> {
  const email = leerCorreo(datos);
  const token = String(datos.get("codigo") ?? "").trim();
  if (!email || !CODIGO.test(token)) return false;

  try {
    const supabase = await crearClienteSesion();
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error || !data.session) return false;
  } catch {
    console.error("ingreso: fallo al verificar el código");
    return false;
  }
  // Fuera del try: redirect() funciona lanzando una excepción.
  redirect("/cuenta");
}
