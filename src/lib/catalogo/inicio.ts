import type { Producto } from "./tipos";

// Selecciones del inicio. Funciones puras: todo sale del catálogo ya cargado.

export const MAX_EN_INICIO = 8;

function porOrdenDestacado(a: Producto, b: Producto): number {
  return (
    a.ordenDestacado - b.ordenDestacado || a.nombre.localeCompare(b.nombre, "es")
  );
}

function porOrdenNuevo(a: Producto, b: Producto): number {
  return a.ordenNuevo - b.ordenNuevo || a.nombre.localeCompare(b.nombre, "es");
}

/** Productos marcados como destacados, por ordenDestacado (menor primero). */
export function productosDestacados(
  productos: Producto[],
  max: number = MAX_EN_INICIO,
): Producto[] {
  return productos
    .filter((p) => p.destacado)
    .sort(porOrdenDestacado)
    .slice(0, max);
}

/** Productos marcados como recién llegados, por ordenNuevo (menor primero). */
export function productosRecienLlegados(
  productos: Producto[],
  max: number = MAX_EN_INICIO,
): Producto[] {
  return productos
    .filter((p) => p.nuevo)
    .sort(porOrdenNuevo)
    .slice(0, max);
}

export function contarPorLinea(
  productos: Producto[],
  slugLinea: string,
): number {
  return productos.filter((p) => p.linea.slug === slugLinea).length;
}

/**
 * Nombres de productos de una línea. Por defecto, los primeros por nombre;
 * con destacadosPrimero, los destacados de la línea van antes.
 */
export function nombresDeLinea(
  productos: Producto[],
  slugLinea: string,
  max: number,
  destacadosPrimero = false,
): string[] {
  const deLinea = productos
    .filter((p) => p.linea.slug === slugLinea)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  if (destacadosPrimero) {
    deLinea.sort(
      (a, b) =>
        Number(b.destacado) - Number(a.destacado) ||
        (a.destacado && b.destacado ? porOrdenDestacado(a, b) : 0),
    );
  }
  return deLinea.slice(0, max).map((p) => p.nombre);
}
