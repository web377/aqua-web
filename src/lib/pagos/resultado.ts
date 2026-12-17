// Lógica de la página de resultado del pago, sin React: qué hacer con cada
// respuesta de /api/pagos/estado y cuándo dejar de preguntar.

import type { EstadoPublicoPago } from "./estado-publico.ts";

/** Cada cuánto se vuelve a preguntar mientras el pago se verifica. */
export const INTERVALO_REVISION_SEGUNDOS = 15;
/** Pasado este tiempo en verificación se deja de consultar. */
export const ESPERA_MAXIMA_SEGUNDOS = 60 * 60;

/** Lo que se sabe de la última consulta. */
export type Consulta =
  | { tipo: "estado"; estado: EstadoPublicoPago }
  | { tipo: "no_encontrado" }
  | { tipo: "error_de_red" }
  | null;

export type Accion =
  /** Se muestra un estado final y no se consulta más. */
  | { accion: "final"; estado: EstadoPublicoPago | "no_encontrado" }
  /** Se sigue en verificación y se vuelve a consultar. */
  | { accion: "reintentar"; enSegundos: number }
  /** Pasó la espera máxima: se deja de consultar. */
  | { accion: "rendirse" };

/**
 * Qué sigue según la última consulta y los segundos desde que se abrió la
 * página. Un error de red no cambia el estado: se sigue reintentando igual.
 */
export function siguienteAccion(consulta: Consulta, segundosTranscurridos: number): Accion {
  if (consulta?.tipo === "no_encontrado") return { accion: "final", estado: "no_encontrado" };
  if (consulta?.tipo === "estado" && consulta.estado !== "verificando") {
    return { accion: "final", estado: consulta.estado };
  }
  // verificando, error de red o todavía sin consulta.
  if (segundosTranscurridos >= ESPERA_MAXIMA_SEGUNDOS) return { accion: "rendirse" };
  return { accion: "reintentar", enSegundos: INTERVALO_REVISION_SEGUNDOS };
}

const ESTADOS: readonly string[] = ["verificando", "aprobado", "rechazado", "no_completado"];

/** Interpreta la respuesta de /api/pagos/estado; cualquier otra cosa es error de red. */
export function consultaDeRespuesta(status: number, cuerpo: unknown): Consulta {
  if (status === 404) return { tipo: "no_encontrado" };
  const estado = (cuerpo as { estado?: unknown } | null)?.estado;
  if (status === 200 && typeof estado === "string" && ESTADOS.includes(estado)) {
    return { tipo: "estado", estado: estado as EstadoPublicoPago };
  }
  return { tipo: "error_de_red" };
}
