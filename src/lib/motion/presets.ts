// Presets de movimiento compartidos por toda la tienda: duraciones, curvas y
// variantes de entrada. Un solo lugar para que el movimiento tenga el mismo
// ritmo en todas las páginas. Se usan con los componentes `m` de motion/react-m
// (dentro del proveedor de src/components/motion/ProveedorMotion.tsx).

import type { Transition, Variants } from "motion/react";

/** Duraciones en segundos. */
export const duraciones = {
  rapida: 0.2,
  media: 0.5,
  lenta: 0.9,
} as const;

/** Curvas: salida suave para entradas, y resorte para gestos. */
export const easings = {
  salida: [0.16, 1, 0.3, 1],
  entrada: [0.7, 0, 0.84, 0],
  lineal: "linear",
} as const;

export const resorte: Transition = { type: "spring", stiffness: 140, damping: 18 };

// Las entradas solo mueven transform (y, escala) y no ocultan con opacity: sin
// JavaScript, o antes de hidratar, el contenido se ve completo.
export const entradas = {
  subir: {
    oculto: { y: 28 },
    visible: { y: 0, transition: { duration: duraciones.media, ease: easings.salida } },
  },
  escalar: {
    oculto: { y: 20, scale: 0.94 },
    visible: {
      y: 0,
      scale: 1,
      transition: { duration: duraciones.media, ease: easings.salida },
    },
  },
} satisfies Record<string, Variants>;

/** Contenedor que escalona la entrada de sus hijos. */
export const escalonado = (paso = 0.08, demora = 0): Variants => ({
  oculto: {},
  visible: { transition: { staggerChildren: paso, delayChildren: demora } },
});

/** Cuándo se considera que algo entró en pantalla (una sola vez). */
export const verUnaVez = { once: true, amount: 0.3 } as const;
