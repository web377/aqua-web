"use client";

import * as m from "motion/react-m";
import { entradas, verUnaVez } from "@/lib/motion/presets";

// Envuelve contenido de un componente de servidor y lo anima al entrar en
// pantalla, con los presets compartidos. Solo mueve transform: sin JavaScript
// el contenido se ve completo.
export function Revelar({
  children,
  className,
  variante = "subir",
  demora = 0,
}: {
  children: React.ReactNode;
  className?: string;
  variante?: keyof typeof entradas;
  /** Segundos de espera antes de entrar, para escalonar hermanos. */
  demora?: number;
}) {
  return (
    <m.div
      className={className}
      initial="oculto"
      whileInView="visible"
      viewport={verUnaVez}
      variants={entradas[variante]}
      transition={{ delay: demora }}
    >
      {children}
    </m.div>
  );
}
