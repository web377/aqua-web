// Reglas puras del registro manual de reembolsos: qué estados lo admiten, el
// saldo, la validación de lo que llega del formulario y los mensajes de error.
// La que manda es registrar_reembolso en la base; esto evita viajes inútiles y
// da mensajes claros. Imports relativos: vitest no resuelve los alias.

import { formatCOP } from "../format";
import type { EstadoPedido } from "./estado-pedido";

export const MAXIMO_NOTA_REEMBOLSO = 300;

/** Estados en los que ya hubo pago. Los de Ribi no están en EstadoPedido pero sí en la base. */
export const ESTADOS_REEMBOLSABLES: readonly string[] = [
  "pagado",
  "enviado_a_ribisoft",
  "error_envio_ribisoft",
  "enviado",
  "entregado",
];

export const MEDIOS_REEMBOLSO = [
  { id: "mercadopago", nombre: "Mercado Pago" },
  { id: "bold", nombre: "Bold" },
  { id: "transferencia", nombre: "Transferencia" },
  { id: "efectivo", nombre: "Efectivo" },
] as const;

export type MedioReembolso = (typeof MEDIOS_REEMBOLSO)[number]["id"];

export const nombreDeMedio = (id: string) =>
  MEDIOS_REEMBOLSO.find((m) => m.id === id)?.nombre ?? id;

/** Lo que falta por devolver; nunca negativo. */
export function saldoReembolsable(totalCop: number, reembolsadoCop: number): number {
  return Math.max(0, totalCop - reembolsadoCop);
}

/** ¿Se ofrece el botón? Estado permitido y saldo pendiente. */
export function puedeRegistrarReembolso(estado: EstadoPedido | string, saldoCop: number): boolean {
  return ESTADOS_REEMBOLSABLES.includes(estado) && saldoCop > 0;
}

/** "150000", "150.000" o " 150 000 " → 150000; cualquier otra cosa → null. */
export function leerMontoCop(texto: string): number | null {
  const limpio = texto.replace(/\s+/g, "");
  const entero = /^\d{1,3}(\.\d{3})+$/.test(limpio) ? limpio.replaceAll(".", "") : limpio;
  if (!/^\d{1,9}$/.test(entero)) return null;
  return Number(entero);
}

export type EntradaReembolso = {
  /** Estado del pedido en la base, leído por el servidor. */
  estado: string;
  /** Saldo por devolver, leído por el servidor. */
  saldoCop: number;
  tipo: string;
  monto: string;
  medio: string;
  nota: string;
};

export type CampoReembolso = "tipo" | "monto" | "medio" | "nota" | "general";

export type ResultadoReembolso =
  | {
      ok: true;
      datos: { tipo: "parcial" | "total"; montoCop: number | null; medio: MedioReembolso; nota: string | null };
    }
  | { ok: false; errores: Partial<Record<CampoReembolso, string>> };

export function validarReembolso(e: EntradaReembolso): ResultadoReembolso {
  if (!ESTADOS_REEMBOLSABLES.includes(e.estado)) {
    return { ok: false, errores: { general: "Este pedido ya no admite reembolsos." } };
  }
  if (e.saldoCop <= 0) {
    return { ok: false, errores: { general: "Este pedido ya está reembolsado por completo." } };
  }

  const errores: Partial<Record<CampoReembolso, string>> = {};
  const tipo = e.tipo === "total" || e.tipo === "parcial" ? e.tipo : null;
  if (!tipo) errores.tipo = "Elige si el reembolso es total o parcial.";

  const medio = MEDIOS_REEMBOLSO.find((m) => m.id === e.medio)?.id;
  if (!medio) errores.medio = "Elige el medio por el que se devolvió el dinero.";

  let montoCop: number | null = null;
  if (tipo === "parcial") {
    montoCop = leerMontoCop(e.monto);
    if (montoCop === null) {
      errores.monto = "Escribe el monto en pesos, solo números y sin decimales.";
    } else if (montoCop < 1 || montoCop >= e.saldoCop) {
      // Devolver todo el saldo es un reembolso total.
      errores.monto = `El monto debe ser mayor a $0 y menor a ${formatCOP(e.saldoCop)}. Para devolver todo, elige "Total".`;
    }
  }

  const nota = e.nota.replace(/\r\n/g, "\n").trim();
  if (nota.length > MAXIMO_NOTA_REEMBOLSO) {
    errores.nota = `La nota admite máximo ${MAXIMO_NOTA_REEMBOLSO} caracteres.`;
  }

  if (Object.keys(errores).length > 0 || !tipo || !medio) return { ok: false, errores };
  return { ok: true, datos: { tipo, montoCop, medio, nota: nota === "" ? null : nota } };
}

/** Mensaje en español para el error de registrar_reembolso; nunca el texto original. */
export function mensajeDeErrorDeReembolso(error: { message?: string }): string {
  if (error.message?.includes("YA_REEMBOLSADO")) return "Este pedido ya está reembolsado por completo.";
  if (error.message?.includes("TRANSICION_INVALIDA")) {
    return "Este pedido ya no admite reembolsos. Recarga la página.";
  }
  if (error.message?.includes("MONTO_INVALIDO")) {
    return "El monto no es válido para el saldo disponible. Recarga la página y revísalo.";
  }
  return "No pudimos registrar el reembolso. Intenta de nuevo.";
}
