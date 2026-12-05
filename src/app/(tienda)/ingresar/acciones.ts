"use server";

import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/admin/acceso";
import {
  CLAVE_AUTORIZACION,
  CODIGO,
  fechaAutorizacion,
  resultadoDeEnvio,
  type ResultadoEnvio,
} from "@/lib/cuenta/ingreso";
import { EMAIL } from "@/lib/pedidos/validar-entrada";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { crearClienteSesion } from "@/lib/supabase/sesion";

// El correo y el código llegan en FormData (Next no imprime su contenido en la
// terminal), nunca se devuelven en la respuesta y no se registran en logs.

function leerCorreo(datos: FormData): string | null {
  const email = String(datos.get("email") ?? "").trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

export async function pedirCodigo(
  datos: FormData,
): Promise<ResultadoEnvio | "correo_invalido" | "falta_autorizacion"> {
  const email = leerCorreo(datos);
  if (!email) return "correo_invalido";
  // Se exige a todo correo, antes de consultar a Supabase.
  if (datos.get("autorizaDatos") !== "si") return "falta_autorizacion";

  try {
    const supabase = await crearClienteSesion();
    // El token de Turnstile es de un solo uso: lo verifica Supabase Auth con su
    // protección CAPTCHA. Si el correo no tiene cuenta, se crea; los datos de
    // options solo se aplican entonces, así que la fecha queda solo al crearla.
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        captchaToken: String(datos.get("turnstileToken") ?? ""),
        data: { [CLAVE_AUTORIZACION]: new Date().toISOString() },
      },
    });
    if (error) console.error("ingreso: envío de código", error.code ?? error.status);
    return resultadoDeEnvio(error);
  } catch {
    console.error("ingreso: fallo al enviar el código");
    return "fallo";
  }
}

/**
 * Deja la fecha de la autorización en clientes. Si la fila ya existe no se toca,
 * y un fallo aquí no impide entrar: la fecha sigue en el usuario de Auth y se
 * vuelve a intentar en el próximo ingreso.
 */
async function guardarAutorizacion(userId: string, fecha: string | null) {
  if (!fecha) return;
  try {
    const { error } = await crearClienteServidor()
      .from("clientes")
      .upsert(
        { user_id: userId, autorizacion_datos_en: fecha },
        { onConflict: "user_id", ignoreDuplicates: true },
      );
    if (error) console.error("ingreso: guardar autorización", error.code);
  } catch {
    console.error("ingreso: fallo al guardar la autorización");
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
    if (data.user && !esAdmin(data.user)) {
      await guardarAutorizacion(data.user.id, fechaAutorizacion(data.user.user_metadata));
    }
  } catch {
    console.error("ingreso: fallo al verificar el código");
    return false;
  }
  // Fuera del try: redirect() funciona lanzando una excepción.
  redirect("/cuenta");
}
