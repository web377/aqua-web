// Opciones de las cookies de sesión (panel y cuentas), compartidas por el cliente
// de sesión y el proxy. La sesión nunca es legible desde JavaScript del navegador.
export const OPCIONES_COOKIE_SESION = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;
