// Qué se le dice a quien pide un código, sin Next ni Supabase para poder probarlo.
// Ninguna respuesta depende de si el correo ya tiene cuenta.

export type ResultadoEnvio = "enviado" | "verificacion" | "espera" | "fallo";

/** Dato del usuario de Auth donde viaja la fecha hasta verificar el código. */
export const CLAVE_AUTORIZACION = "autorizacion_datos_en";

/** La fecha anotada al crear la cuenta, o null si no hay una válida. */
export function fechaAutorizacion(
  metadatos: Record<string, unknown> | undefined,
): string | null {
  const fecha = metadatos?.[CLAVE_AUTORIZACION];
  return typeof fecha === "string" && !Number.isNaN(Date.parse(fecha)) ? fecha : null;
}

// Estos errores sí dependen de la cuenta (no existe y no se puede crear, o está
// bloqueada): se responde igual que a un envío correcto.
const SEGUN_LA_CUENTA = ["signup_disabled", "otp_disabled", "user_banned"];

export function resultadoDeEnvio(
  error: { code?: string; status?: number } | null,
): ResultadoEnvio {
  if (!error) return "enviado";
  if (error.code === "captcha_failed") return "verificacion";
  if (error.status === 429) return "espera";
  if (error.code && SEGUN_LA_CUENTA.includes(error.code)) return "enviado";
  return "fallo";
}

export const CODIGO = /^\d{6}$/;
