"use client";

import { LazyMotion, MotionConfig, domAnimation } from "motion/react";

// Proveedor único de motion para la tienda. LazyMotion carga solo las
// funciones mínimas (animaciones, hover, foco, tap y entrada en pantalla) y
// `strict` obliga a usar los componentes `m` ligeros. MotionConfig con
// reducedMotion="user" apaga el movimiento de transformaciones cuando la
// persona pidió "reducir movimiento".
export function ProveedorMotion({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
