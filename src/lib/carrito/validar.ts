// Arma la respuesta de /api/carrito/validar. Función pura: recibe el catálogo y
// las líneas ya saneadas. Todo precio sale del catálogo del servidor.

import type { Producto } from "../catalogo/tipos";
import type { LineaCarrito } from "./carrito";

export type EstadoLinea = "ok" | "agotado" | "sin_precio" | "no_existe";

export type LineaValidada = {
  codigo: string;
  cantidad: number;
  estado: EstadoLinea;
  producto: { slug: string; nombre: string } | null;
  presentacion: string | null;
  aroma: string | null;
  /** Solo con estado "ok". */
  precioCop: number | null;
  subtotalCop: number | null;
};

export type RespuestaValidacion = {
  lineas: LineaValidada[];
  /** Suma solo las líneas con estado "ok". */
  subtotalCop: number;
};

export function validarCarrito(
  productos: Producto[],
  lineas: LineaCarrito[],
): RespuestaValidacion {
  const porCodigo = new Map<
    string,
    { producto: Producto; variante: Producto["variantes"][number] }
  >();
  for (const producto of productos) {
    for (const variante of producto.variantes) {
      porCodigo.set(variante.codigo.replace(/\s+/g, "").toUpperCase(), {
        producto,
        variante,
      });
    }
  }

  let subtotalCop = 0;
  const validadas = lineas.map((linea): LineaValidada => {
    const encontrada = porCodigo.get(linea.codigo);
    if (!encontrada) {
      return {
        codigo: linea.codigo,
        cantidad: linea.cantidad,
        estado: "no_existe",
        producto: null,
        presentacion: null,
        aroma: null,
        precioCop: null,
        subtotalCop: null,
      };
    }
    const { producto, variante } = encontrada;
    const base = {
      codigo: linea.codigo,
      cantidad: linea.cantidad,
      producto: { slug: producto.slug, nombre: producto.nombre },
      presentacion: variante.presentacion,
      aroma: variante.aroma,
    };
    // Una variante agotada no se vende aunque tenga precio.
    if (!variante.disponible) {
      return { ...base, estado: "agotado", precioCop: null, subtotalCop: null };
    }
    if (variante.precioCop === null) {
      return { ...base, estado: "sin_precio", precioCop: null, subtotalCop: null };
    }
    const subtotal = variante.precioCop * linea.cantidad;
    subtotalCop += subtotal;
    return {
      ...base,
      estado: "ok",
      precioCop: variante.precioCop,
      subtotalCop: subtotal,
    };
  });

  return { lineas: validadas, subtotalCop };
}
