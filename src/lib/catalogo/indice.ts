// Índice liviano para las sugerencias del buscador: viaja al navegador, así que
// solo lleva lo que se muestra o se usa para buscar.

import { precioDesde } from "./filtrar";
import type { Producto } from "./tipos";

export type ProductoIndice = {
  slug: string;
  nombre: string;
  codigos: string[];
  /** Slug de la línea: elige el ícono del marcador. */
  linea: string;
  /** Ruta en Supabase Storage; null = todavía sin imagen. */
  foto: string | null;
  precioDesde: number | null;
  /** Para las sugerencias del carrito vacío. */
  destacado: boolean;
};

/** Conserva el orden recibido (por nombre), el mismo de /catalogo. */
export function construirIndice(productos: Producto[]): ProductoIndice[] {
  return productos.map((p) => ({
    slug: p.slug,
    nombre: p.nombre,
    codigos: p.variantes.map((v) => v.codigo),
    linea: p.linea.slug,
    foto: p.imagenPath,
    precioDesde: precioDesde(p),
    destacado: p.destacado,
  }));
}
