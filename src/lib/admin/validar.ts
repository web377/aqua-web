// Validación de entradas de las Server Actions del panel.

export const MAXIMO_DESCRIPCION = 2000;

export function esUuid(valor: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    valor,
  );
}

export const ACCIONES_MASIVAS = ["publicar", "ocultar", "agotar", "disponer"] as const;
export type AccionMasiva = (typeof ACCIONES_MASIVAS)[number];
export const MAXIMO_MASIVA = 100;

/** Acción sobre varios productos; null si la entrada no es válida. */
export function validarAccionMasiva(
  datos: FormData,
): { accion: AccionMasiva; ids: string[] } | null {
  const accion = ACCIONES_MASIVAS.find((a) => a === datos.get("accion"));
  const ids = datos.getAll("id");
  if (!accion || ids.length === 0 || ids.length > MAXIMO_MASIVA) return null;
  if (!ids.every((id): id is string => typeof id === "string" && esUuid(id))) {
    return null;
  }
  return { accion, ids: [...new Set(ids)] };
}
