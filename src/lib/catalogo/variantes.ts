import type { Producto, Variante } from "./tipos";

/**
 * Variante pedida por código (sin distinguir mayúsculas). Si no existe o no
 * viene, la primera disponible con precio; si no hay, la primera disponible;
 * si no, la primera. undefined solo si el producto no tiene variantes.
 */
export function elegirVariante(
  producto: Producto,
  codigo?: string,
): Variante | undefined {
  const { variantes } = producto;
  if (codigo) {
    const buscado = codigo.trim().toLowerCase();
    const pedida = variantes.find((v) => v.codigo.toLowerCase() === buscado);
    if (pedida) return pedida;
  }
  return (
    variantes.find((v) => v.disponible && v.precioCop !== null) ??
    variantes.find((v) => v.disponible) ??
    variantes[0]
  );
}

/** Aromas distintos (sin null), en el orden de las variantes. */
export function aromasDe(producto: Producto): string[] {
  const aromas: string[] = [];
  for (const variante of producto.variantes) {
    if (variante.aroma !== null && !aromas.includes(variante.aroma)) {
      aromas.push(variante.aroma);
    }
  }
  return aromas;
}

/**
 * Variantes de ese aroma, en orden. Si el producto no maneja aroma
 * (aroma = null), son todas.
 */
export function presentacionesPara(
  producto: Producto,
  aroma: string | null,
): Variante[] {
  return producto.variantes.filter((v) => v.aroma === aroma);
}

/**
 * Al cambiar de aroma se intenta conservar la presentación: la variante del
 * aroma nuevo con la misma presentación que la actual; si no existe, la
 * primera de ese aroma. Si el aroma no existe, se queda la actual.
 */
export function varianteAlCambiarAroma(
  producto: Producto,
  actual: Variante,
  aromaNuevo: string,
): Variante {
  const delAroma = presentacionesPara(producto, aromaNuevo);
  return (
    delAroma.find((v) => v.presentacion === actual.presentacion) ??
    delAroma[0] ??
    actual
  );
}
