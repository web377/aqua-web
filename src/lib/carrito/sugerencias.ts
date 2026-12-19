import type { ProductoIndice } from "@/lib/catalogo/indice";

/**
 * Elige los productos que se sugieren dentro del carrito. Función pura: no sabe
 * de React ni de red, para probarla sola.
 *
 * Puntaje (gana el mayor; a igual puntaje se respeta el orden del índice):
 * - +2 si es de una línea que ya está en el carrito (lo más probable que sirva).
 * - +1 si es destacado.
 * - +1 si con una sola unidad se completa el mínimo de pago en línea.
 * Se excluyen los productos que ya están en el carrito y los que no tienen precio.
 */
export function elegirSugerencias(
  indice: ProductoIndice[],
  slugsEnCarrito: ReadonlySet<string>,
  /** Lo que falta para el mínimo de pago en línea; 0 si ya se cumple. */
  faltaParaMinimo: number,
  maximo = 8,
): ProductoIndice[] {
  const lineaPorSlug = new Map(indice.map((p) => [p.slug, p.linea]));
  const lineasEnCarrito = new Set(
    [...slugsEnCarrito].map((slug) => lineaPorSlug.get(slug)).filter(Boolean),
  );

  return indice
    .map((p, orden) => ({ p, orden }))
    .filter(({ p }) => !slugsEnCarrito.has(p.slug) && p.precioDesde !== null)
    .map(({ p, orden }) => {
      let puntaje = 0;
      if (lineasEnCarrito.has(p.linea)) puntaje += 2;
      if (p.destacado) puntaje += 1;
      if (faltaParaMinimo > 0 && (p.precioDesde ?? 0) >= faltaParaMinimo) puntaje += 1;
      return { p, orden, puntaje };
    })
    .sort((a, b) => b.puntaje - a.puntaje || a.orden - b.orden)
    .slice(0, maximo)
    .map(({ p }) => p);
}

/** Etapa de la barra de avance del carrito. */
export type MetaCarrito =
  | { tipo: "minimo"; falta: number; meta: number }
  | { tipo: "domicilio"; falta: number; meta: number }
  | { tipo: "completo" };

/**
 * Qué meta mostrar arriba del carrito: primero el mínimo para pagar en línea
 * (si el pago en línea está activo) y después el domicilio gratis.
 */
export function metaDelCarrito(
  subtotalCop: number,
  minimoPagoEnLinea: number | null,
  domicilioGratisDesde: number,
): MetaCarrito {
  if (minimoPagoEnLinea !== null && subtotalCop < minimoPagoEnLinea) {
    return { tipo: "minimo", falta: minimoPagoEnLinea - subtotalCop, meta: minimoPagoEnLinea };
  }
  if (subtotalCop < domicilioGratisDesde) {
    return { tipo: "domicilio", falta: domicilioGratisDesde - subtotalCop, meta: domicilioGratisDesde };
  }
  return { tipo: "completo" };
}
