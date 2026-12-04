// Reglas del consentimiento de Google Analytics. Sin acceso al navegador: se
// pueden probar solas.

export type Decision = "aceptado" | "rechazado";

export const CLAVE_CONSENTIMIENTO = "aqua-consentimiento-analitica";
const SEIS_MESES_MS = 183 * 24 * 60 * 60 * 1000;

export function guardarDecision(decision: Decision, ahora: number): string {
  return JSON.stringify({ decision, fecha: ahora });
}

/** null: no hay decisión vigente y se debe preguntar. */
export function leerDecision(texto: string | null, ahora: number): Decision | null {
  if (!texto) return null;
  try {
    const { decision, fecha } = JSON.parse(texto) as { decision?: unknown; fecha?: unknown };
    if (decision !== "aceptado" && decision !== "rechazado") return null;
    if (typeof fecha !== "number" || fecha > ahora || ahora - fecha >= SEIS_MESES_MS) {
      return null;
    }
    return decision;
  } catch {
    return null;
  }
}

/** Texto del aviso: nombra solo los servicios que de verdad se usan. */
export function textoAvisoCookies(hayAnalitica: boolean, hayInstagram: boolean): string {
  const partes = [
    ...(hayAnalitica ? ["de Google Analytics para medir las visitas"] : []),
    ...(hayInstagram ? ["de Instagram para mostrar nuestras publicaciones"] : []),
  ];
  return `Usamos cookies ${partes.join(" y ")}.`;
}

/** Zonas privadas: ahí Google Analytics no se carga ni envía nada. */
export function rutaSinAnalitica(ruta: string): boolean {
  return /^\/(admin|cuenta|ingresar)(\/|$)/.test(ruta);
}

/** El identificador de medición, solo si tiene la forma "G-XXXX". */
export function idDeAnalitica(valor: string | undefined): string | null {
  return valor && /^G-[A-Z0-9]+$/.test(valor) ? valor : null;
}
