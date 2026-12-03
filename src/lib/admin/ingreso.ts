// Qué pasó con un intento de ingreso al panel, sin Next ni Supabase para poder
// probarlo. El CAPTCHA lo comprueba Supabase Auth dentro de signInWithPassword.

export type ResultadoIngreso =
  | "ok"
  | "verificacion"
  | "credenciales"
  | "sin_acceso";

export function resultadoDeIngreso({
  codigoError,
  hayUsuario,
  esAdmin,
}: {
  codigoError: string | undefined;
  hayUsuario: boolean;
  esAdmin: boolean;
}): ResultadoIngreso {
  if (codigoError === "captcha_failed") return "verificacion";
  if (codigoError !== undefined || !hayUsuario) return "credenciales";
  return esAdmin ? "ok" : "sin_acceso";
}
