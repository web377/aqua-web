// Lógica pura del panel de PQR: estados, acciones, pestañas y filtros.

export type EstadoPqr = "recibida" | "en_tramite" | "respondida" | "cerrada";

export type AccionPqr = "tramitar" | "responder" | "cerrar";

// El chip siempre lleva texto; el color solo refuerza. Pares con contraste AA.
export const CHIPS_PQR: Record<EstadoPqr, { texto: string; clases: string }> = {
  recibida: { texto: "Recibida", clases: "bg-amber-100 text-amber-900" },
  en_tramite: { texto: "En trámite", clases: "bg-blue-100 text-blue-900" },
  respondida: { texto: "Respondida", clases: "bg-green-100 text-green-900" },
  cerrada: { texto: "Cerrada", clases: "bg-gray-line text-ink" },
};

/**
 * Qué se ofrece en cada estado. Es solo para la interfaz: la que manda es
 * cambiar_estado_pqr en la base.
 */
export function accionesPqr(estado: EstadoPqr): AccionPqr[] {
  switch (estado) {
    case "recibida":
      return ["responder", "tramitar"];
    case "en_tramite":
      return ["responder"];
    case "respondida":
      return ["cerrar"];
    case "cerrada":
      return [];
  }
}

export function mensajeDeErrorPqr(error: { message?: string }): string {
  return error.message?.includes("TRANSICION_INVALIDA")
    ? "Esta PQR ya cambió de estado. Recarga la página."
    : "No pudimos guardar el cambio. Intenta de nuevo.";
}

export const MAXIMO_RESPUESTA = 2000;

/** Respuesta recortada: null si está vacía y false si es muy larga. */
export function leerRespuesta(valor: string): string | null | false {
  const respuesta = valor.replace(/\r\n/g, "\n").trim();
  if (respuesta.length > MAXIMO_RESPUESTA) return false;
  return respuesta === "" ? null : respuesta;
}

/** Las que todavía no tienen respuesta. */
export const ESTADOS_ABIERTOS: EstadoPqr[] = ["recibida", "en_tramite"];

export const PESTANAS_PQR = [
  {
    id: "abiertas",
    etiqueta: "Abiertas",
    estado: null,
    vacio: "No hay PQR abiertas. Los clientes están contentos.",
  },
  { id: "recibidas", etiqueta: "Recibidas", estado: "recibida", vacio: "No hay PQR nuevas por atender." },
  { id: "en_tramite", etiqueta: "En trámite", estado: "en_tramite", vacio: "No tienes PQR en trámite." },
  { id: "respondidas", etiqueta: "Respondidas", estado: "respondida", vacio: "Aquí verás las PQR que vayas respondiendo." },
  { id: "cerradas", etiqueta: "Cerradas", estado: "cerrada", vacio: "Aquí quedarán las PQR cerradas." },
  { id: "todas", etiqueta: "Todas", estado: null, vacio: "Todavía no ha llegado ninguna PQR." },
] as const;

export type PestanaPqr = (typeof PESTANAS_PQR)[number]["id"];

export function esRadicado(valor: string): boolean {
  return /^PQR-\d{4}-\d{6}$/.test(valor);
}

type Parametro = string | string[] | undefined;
const primero = (valor: Parametro) => (Array.isArray(valor) ? valor[0] : valor);

/** Todo valor inválido cae al valor por defecto. En la URL solo va un radicado. */
export function leerFiltrosPqr(parametros: Record<string, Parametro>): {
  pestana: PestanaPqr;
  q: string;
  pagina: number;
} {
  const pedida = primero(parametros.pestana);
  const pestana = PESTANAS_PQR.find((p) => p.id === pedida)?.id ?? "recibidas";
  const texto = (primero(parametros.q) ?? "").trim().toUpperCase();
  const pagina = primero(parametros.pagina) ?? "";
  return {
    pestana,
    q: esRadicado(texto) ? texto : "",
    pagina: /^[1-9]\d{0,5}$/.test(pagina) ? Number(pagina) : 1,
  };
}

export function urlPqr({
  pestana,
  q,
  pagina,
}: {
  pestana?: PestanaPqr;
  q?: string;
  pagina?: number;
}): string {
  const parametros = new URLSearchParams();
  if (pestana) parametros.set("pestana", pestana);
  if (q) parametros.set("q", q);
  if (pagina && pagina > 1) parametros.set("pagina", String(pagina));
  const consulta = parametros.toString();
  return consulta ? `/admin/pqr?${consulta}` : "/admin/pqr";
}
