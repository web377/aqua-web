import type { CSSProperties } from "react";

// Piezas de estilo compartidas por las secciones del inicio.

export const contenedor = "mx-auto w-full max-w-7xl px-4 md:px-6";
export const seccion = "py-12 md:py-16";
export const tituloSeccion =
  "acento text-2xl font-bold tracking-tight text-primary md:text-3xl";

const botonBase =
  "pulsable inline-flex min-h-12 items-center justify-center rounded-full px-6 text-center font-semibold";
export const botonPrimario = `${botonBase} bg-primary text-white focus-visible:outline-primary`;
export const botonSecundario = `${botonBase} border-2 border-primary bg-white text-primary`;
export const botonBlanco = `${botonBase} bg-white text-primary focus-visible:outline-white`;

// Bloques enlazados: sombra suave y 2 px hacia arriba al pasar el mouse
// (solo transform y sombra; sin movimiento si el usuario lo pidió).
export const bloqueEnlazado =
  "shadow-suave transition-[translate,scale] duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-16px_rgb(10_56_113/0.35)]";

/** Retraso escalonado de la animación de entrada (máximo 350 ms). */
export function retraso(indice: number): CSSProperties {
  return { "--retraso": `${Math.min(indice * 60, 350)}ms` } as CSSProperties;
}

// Vidrio compartido (nosotros, contacto, Instagram). El claro va sobre fondos
// claros con manchas de color; el oscuro, sobre la franja azul de la marca.
// La elevación al pasar el mouse mueve solo transform.
export const vidrioClaro =
  "rounded-3xl border border-white/70 bg-white/60 shadow-[inset_0_1px_0_rgb(255_255_255/0.8),0_20px_40px_-24px_rgb(10_56_113/0.35)] backdrop-blur-md";
export const vidrioOscuro =
  "rounded-3xl border border-white/25 bg-white/10 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_24px_40px_-24px_rgb(0_0_0/0.55)] backdrop-blur-xl";
export const elevarAlPasar =
  "transition-[translate] duration-200 motion-safe:hover:-translate-y-1";
