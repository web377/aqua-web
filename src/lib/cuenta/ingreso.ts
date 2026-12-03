// Qué se le dice a quien pide un código, sin Next ni Supabase para poder probarlo.
// Ninguna respuesta depende de si el correo ya tiene cuenta.

export type ResultadoEnvio = "enviado" | "verificacion" | "espera" | "fallo";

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
