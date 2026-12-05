// Lógica pura del panel de pedidos: estados visibles, etiquetas, pestañas,
// filtros y textos. Sin acceso a datos, para poder probarla. Import relativo
// porque vitest no resuelve los alias.

import { business } from "../../../content/business";
import { formatCOP } from "../format";

export type EstadoPedido =
  | "pendiente_pago"
  | "pagado"
  | "enviado"
  | "entregado"
  | "vencido"
  | "cancelado";

export type MetodoEntrega =
  | "domicilio"
  | "recoger_en_tienda"
  | "envio_otra_ciudad";

/**
 * Un pendiente cuyo plazo ya pasó se muestra como vencido aunque en la base
 * siga "pendiente_pago": marcar_pedidos_vencidos solo corre cada 15 minutos.
 */
export function estadoVisible(
  pedido: { estado: EstadoPedido; vence_en: string | Date },
  ahora: Date,
): EstadoPedido {
  if (
    pedido.estado === "pendiente_pago" &&
    new Date(pedido.vence_en).getTime() < ahora.getTime()
  ) {
    return "vencido";
  }
  return pedido.estado;
}

// El chip siempre lleva texto; el color solo refuerza. Pares con contraste AA.
export const CHIPS: Record<EstadoPedido, { texto: string; clases: string }> = {
  pendiente_pago: {
    texto: "Pendiente de pago",
    clases: "bg-amber-100 text-amber-900",
  },
  vencido: { texto: "Vencido", clases: "bg-gray-line text-ink" },
  pagado: { texto: "Pagado", clases: "bg-green-100 text-green-900" },
  enviado: { texto: "Enviado", clases: "bg-indigo-100 text-indigo-900" },
  entregado: { texto: "Entregado", clases: "bg-teal-100 text-teal-900" },
  cancelado: {
    texto: "Cancelado",
    clases: "border border-gray-muted bg-white text-gray-text",
  },
};

export type AccionPedido = "confirmar" | "cancelar" | "enviar" | "entregar";

/**
 * Qué acciones se ofrecen según el estado visible y la entrega. Es solo para la
 * interfaz: la que manda es cambiar_estado_pedido en la base.
 */
export function accionesPermitidas(
  estado: EstadoPedido,
  metodo: MetodoEntrega,
): AccionPedido[] {
  switch (estado) {
    case "pendiente_pago":
    case "vencido":
      return ["confirmar", "cancelar"];
    case "pagado":
      // Lo que se recoge en la tienda no pasa por "enviado".
      return metodo === "recoger_en_tienda" ? ["entregar"] : ["enviar"];
    case "enviado":
      return ["entregar"];
    default:
      return [];
  }
}

/**
 * Mensaje para la persona a partir del error de la base. Nunca se muestra el
 * texto original: podría traer datos del comprador.
 */
export function mensajeDeErrorDeCambio(error: { message?: string }): string {
  return error.message?.includes("TRANSICION_INVALIDA")
    ? "Este pedido ya cambió de estado. Recarga la página."
    : "No pudimos guardar el cambio. Intenta de nuevo.";
}

export function esNumeroDePedido(numero: string): boolean {
  return /^AQ-\d{4}-\d{6}$/.test(numero);
}

export const MAXIMO_MOTIVO = 200;

/**
 * Texto opcional del historial (motivo de cancelación, o guía al enviar),
 * recortado: null si no hay y false si es muy largo.
 */
export function leerMotivo(valor: string): string | null | false {
  // El formulario envía los saltos de línea como \r\n; el campo los cuenta como uno.
  const motivo = valor.replace(/\r\n/g, "\n").trim();
  if (motivo.length > MAXIMO_MOTIVO) return false;
  return motivo === "" ? null : motivo;
}

export const ETIQUETAS_METODO: Record<MetodoEntrega, string> = {
  domicilio: "Domicilio",
  recoger_en_tienda: "Recoge en tienda",
  envio_otra_ciudad: "Envío a otra ciudad",
};

/** "Vence en 18 h" o "Vence en 40 min"; null si ya venció. */
export function tiempoRestante(
  venceEn: string | Date,
  ahora: Date,
): string | null {
  const ms = new Date(venceEn).getTime() - ahora.getTime();
  if (!(ms > 0)) return null;
  const minutos = Math.floor(ms / 60_000);
  if (minutos >= 60) return `Vence en ${Math.floor(minutos / 60)} h`;
  // Con menos de un minuto se dice "1 min", nunca "0 min".
  return `Vence en ${Math.max(1, minutos)} min`;
}

/**
 * Domicilio fuera de las zonas y bajo el umbral: se guarda en 0 pero no es gratis,
 * su costo se acuerda por WhatsApp.
 */
export function domicilioPorCoordinar(pedido: {
  metodo_entrega: MetodoEntrega;
  zona?: string | null;
  subtotal_cop?: number;
}): boolean {
  return (
    pedido.metodo_entrega === "domicilio" &&
    pedido.zona === null &&
    pedido.subtotal_cop !== undefined &&
    pedido.subtotal_cop < business.domicilioGratisDesde
  );
}

/** Texto de la línea de domicilio en los totales. */
export function textoDomicilio(
  metodo: MetodoEntrega,
  domicilioCop: number,
  porCoordinar = false,
): string {
  if (porCoordinar) return "Domicilio por coordinar";
  if (metodo === "recoger_en_tienda") return "Recoge en tienda";
  if (metodo === "envio_otra_ciudad") return "Flete por coordinar";
  return domicilioCop === 0 ? "Gratis" : formatCOP(domicilioCop);
}

export const PESTANAS = [
  {
    id: "por_confirmar",
    etiqueta: "Por confirmar pago",
    vacio: "No hay pedidos esperando confirmación de pago.",
  },
  { id: "vencidos", etiqueta: "Vencidos", vacio: "No hay pedidos vencidos." },
  {
    id: "por_despachar",
    etiqueta: "Por despachar",
    vacio: "No hay pedidos pagados por despachar.",
  },
  { id: "enviados", etiqueta: "Enviados", vacio: "No hay pedidos enviados." },
  { id: "entregados", etiqueta: "Entregados", vacio: "No hay pedidos entregados." },
  {
    id: "con_error",
    etiqueta: "Con error",
    vacio: "No hay pedidos con error de envío a Ribi.",
  },
  { id: "todos", etiqueta: "Todos", vacio: "Todavía no hay pedidos." },
] as const;

export type Pestana = (typeof PESTANAS)[number]["id"];

export type FiltroPestana =
  | { tipo: "pendientes_vigentes" }
  | { tipo: "vencidos" }
  | { tipo: "estados"; estados: EstadoPedido[] }
  | { tipo: "error_ribi" }
  | { tipo: "todos" };

/** Qué pedidos entran en cada pestaña. */
export function filtroDePestana(pestana: Pestana): FiltroPestana {
  switch (pestana) {
    case "por_confirmar":
      return { tipo: "pendientes_vigentes" };
    case "vencidos":
      return { tipo: "vencidos" };
    case "por_despachar":
      return { tipo: "estados", estados: ["pagado"] };
    case "enviados":
      return { tipo: "estados", estados: ["enviado"] };
    case "entregados":
      return { tipo: "estados", estados: ["entregado"] };
    case "con_error":
      // No es un estado del pedido: se mira el envío a Ribi (ribi_estado).
      return { tipo: "error_ribi" };
    case "todos":
      return { tipo: "todos" };
  }
}

export type Filtros = {
  pestana: Pestana;
  /** Número de pedido completo, o "". */
  q: string;
  pagina: number;
  /** La URL traía una búsqueda que no es un número de pedido: se ignora. */
  qRechazada?: true;
};

const NUMERO_PEDIDO = /^AQ-\d{4}-\d{6}$/i;

type Parametro = string | string[] | undefined;

const primero = (valor: Parametro) => (Array.isArray(valor) ? valor[0] : valor);

/** Todo valor inválido cae al valor por defecto. */
export function leerFiltros(parametros: Record<string, Parametro>): Filtros {
  const pestanaPedida = primero(parametros.pestana);
  const pestana =
    PESTANAS.find((p) => p.id === pestanaPedida)?.id ?? "todos";

  // En la URL solo se acepta un número de pedido AQ-AAAA-NNNNNN. Los dígitos
  // (pueden ser un documento) se buscan por POST, y con cualquier otro texto no
  // se consulta nada.
  const qPedida = (primero(parametros.q) ?? "").trim();
  const q = NUMERO_PEDIDO.test(qPedida) ? qPedida.toUpperCase() : "";

  const paginaPedida = primero(parametros.pagina) ?? "";
  const pagina = /^[1-9]\d{0,5}$/.test(paginaPedida) ? Number(paginaPedida) : 1;

  return {
    pestana,
    q,
    pagina,
    ...(qPedida !== "" && q === "" ? { qRechazada: true as const } : {}),
  };
}

/**
 * Cómo se busca: AQ-AAAA-NNNNNN es un número de pedido; solo dígitos puede ser
 * un documento o el final de un número. Cualquier otra cosa no busca nada.
 */
export function interpretarBusqueda(
  q: string,
): { tipo: "numero" | "digitos"; valor: string } | null {
  if (NUMERO_PEDIDO.test(q)) return { tipo: "numero", valor: q.toUpperCase() };
  if (/^\d+$/.test(q)) return { tipo: "digitos", valor: q };
  return null;
}

/** Lo que acepta la búsqueda por POST: de 5 a 15 dígitos, como un documento. */
export function esBusquedaPorDigitos(q: string): boolean {
  return /^\d{5,15}$/.test(q);
}

export const MAXIMO_SUGERENCIAS = 6;

/**
 * Pedidos cuyo número contiene lo escrito (desde 2 caracteres). Se filtra en el
 * navegador: lo escrito puede ser parte de un documento y así no sale de ahí.
 */
export function sugerirNumeros<T extends { numero: string }>(
  pedidos: T[],
  texto: string,
): T[] {
  const buscado = texto.trim().toUpperCase();
  if (buscado.length < 2) return [];
  return pedidos.filter((p) => p.numero.includes(buscado)).slice(0, MAXIMO_SUGERENCIAS);
}

/** URL de la lista. Solo se usa con números de pedido: nunca con documentos. */
export function urlLista({ pestana, q, pagina }: Partial<Filtros>): string {
  const parametros = new URLSearchParams();
  if (pestana) parametros.set("pestana", pestana);
  if (q) parametros.set("q", q);
  if (pagina && pagina > 1) parametros.set("pagina", String(pagina));
  const consulta = parametros.toString();
  return consulta ? `/admin/pedidos?${consulta}` : "/admin/pedidos";
}
