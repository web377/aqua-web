// Cuándo vence la sesión del panel. Sin Next ni Supabase, para poder probarlo y
// para que lo usen igual el proxy y requerirAdmin. Las cuentas de clientes no
// pasan por aquí.

// Import relativo: vitest no resuelve los alias.
import { OPCIONES_COOKIE_SESION } from "../supabase/cookies-sesion";

/** Sin páginas ni acciones del panel durante este tiempo, la sesión se cierra. */
export const INACTIVIDAD_MAXIMA_MS = 120 * 60 * 1000;

/** Mientras se escribe, la actividad se anota como máximo una vez en este tiempo. */
export const INTERVALO_RENOVACION_MS = 5 * 60 * 1000;

/** Tope desde el ingreso con contraseña, aunque haya actividad. */
export const DURACION_MAXIMA_MS = 12 * 60 * 60 * 1000;

/** Guarda la hora (en ms) de la última actividad en el panel. */
export const COOKIE_ACTIVIDAD = "aqua_panel_actividad";

export const OPCIONES_COOKIE_ACTIVIDAD = {
  ...OPCIONES_COOKIE_SESION,
  path: "/admin",
  // Quien decide si venció es el servidor; la cookie solo tiene que durar tanto
  // como la sesión más larga posible.
  maxAge: DURACION_MAXIMA_MS / 1000,
};

// Margen entre los relojes de dos servidores.
const DESFASE_TOLERADO_MS = 60 * 1000;

export function leerActividad(valor: string | undefined): number | null {
  return valor && /^\d{1,15}$/.test(valor) ? Number(valor) : null;
}

/**
 * Hora del ingreso con contraseña según el claim amr, en ms. Supabase la entrega
 * en segundos y la conserva al renovar el token.
 */
export function momentoDeIngreso(amr: unknown): number | null {
  if (!Array.isArray(amr)) return null;
  const metodo = amr.find(
    (m) => (m as { method?: unknown } | null)?.method === "password",
  ) as { timestamp?: unknown } | undefined;
  return typeof metodo?.timestamp === "number" ? metodo.timestamp * 1000 : null;
}

/** Ante cualquier dato que falte, la sesión se da por vencida. */
export function sesionVencida({
  ahora,
  ultimaActividad,
  ingreso,
}: {
  ahora: number;
  ultimaActividad: number | null;
  ingreso: number | null;
}): boolean {
  if (ultimaActividad === null || ingreso === null) return true;
  // Una hora en el futuro es una cookie alterada.
  if (ultimaActividad - ahora > DESFASE_TOLERADO_MS) return true;
  return (
    ahora - ultimaActividad >= INACTIVIDAD_MAXIMA_MS || ahora - ingreso >= DURACION_MAXIMA_MS
  );
}
