import type { CSSProperties } from "react";

// Piezas de estilo compartidas por las secciones del inicio.

export const contenedor = "mx-auto w-full max-w-7xl px-4 md:px-6";
export const seccion = "py-12 md:py-16";
export const tituloSeccion =
  "text-2xl font-bold tracking-tight text-primary md:text-3xl";

const botonBase =
  "inline-flex min-h-12 items-center justify-center rounded-full px-6 text-center font-semibold transition-transform duration-150 motion-safe:active:scale-[0.98]";
export const botonPrimario = `${botonBase} bg-primary text-white focus-visible:outline-primary`;
export const botonSecundario = `${botonBase} border-2 border-primary bg-white text-primary`;
export const botonBlanco = `${botonBase} bg-white text-primary focus-visible:outline-white`;

// Bloques enlazados: sombra suave y 2 px hacia arriba al pasar el mouse
// (solo transform y sombra; sin movimiento si el usuario lo pidió).
export const bloqueEnlazado =
  "shadow-suave transition-[transform,box-shadow] duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-16px_rgb(10_56_113/0.35)]";

/** Retraso escalonado de la animación de entrada (máximo 350 ms). */
export function retraso(indice: number): CSSProperties {
  return { "--retraso": `${Math.min(indice * 60, 350)}ms` } as CSSProperties;
}
