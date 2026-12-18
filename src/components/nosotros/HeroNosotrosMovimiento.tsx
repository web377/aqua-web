"use client";

import { useRef } from "react";
import { Building2, CalendarDays, Factory } from "lucide-react";
import { useReducedMotion, useScroll, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { contenedor } from "@/components/inicio/estilos";
import { entradas, escalonado, resorte } from "@/lib/motion/presets";

const vidrio =
  "rounded-3xl border border-white/25 bg-white/10 p-5 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_24px_40px_-24px_rgb(0_0_0/0.55)] backdrop-blur-xl";

// Portada en capas: fondo de color, manchas de luz y ondas de agua que se
// desplazan a distinta velocidad al bajar (profundidad por parallax), y tarjetas
// de vidrio que entran escalonadas. El movimiento solo ocurre con el scroll o
// al entrar: nada se mueve solo, y con "reducir movimiento" todo queda quieto.
export function HeroNosotrosMovimiento({
  anio,
  anios,
  ciudad,
}: {
  anio: number;
  anios: number;
  ciudad: string;
}) {
  const raiz = useRef<HTMLElement>(null);
  const quieto = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: raiz, offset: ["start start", "end start"] });
  const recorrido = quieto ? 0 : 1;
  const yLuz = useTransform(scrollYProgress, [0, 1], [0, 140 * recorrido]);
  const yOndas = useTransform(scrollYProgress, [0, 1], [0, 80 * recorrido]);
  const yTarjetas = useTransform(scrollYProgress, [0, 1], [0, -40 * recorrido]);

  return (
    <section
      ref={raiz}
      aria-labelledby="titulo-nosotros"
      className="relative isolate overflow-hidden bg-primary text-white"
    >
      <m.div
        aria-hidden="true"
        style={{ y: yLuz }}
        className="pointer-events-none absolute -left-40 -top-40 -z-10 size-[40rem] rounded-full bg-[radial-gradient(closest-side,rgb(2_132_199/0.6),transparent)]"
      />
      <m.div
        aria-hidden="true"
        style={{ y: yOndas }}
        className="pointer-events-none absolute -bottom-48 -right-48 -z-10 size-[44rem] rounded-full bg-[radial-gradient(closest-side,rgb(2_132_199/0.4),transparent)]"
      />
      {/* Ondas de agua concéntricas. */}
      <m.svg
        aria-hidden="true"
        style={{ y: yOndas }}
        viewBox="0 0 400 400"
        className="pointer-events-none absolute -right-24 top-1/2 -z-10 size-[28rem] -translate-y-1/2 text-white md:right-8"
      >
        {[60, 100, 140, 180, 220].map((r, i) => (
          <circle
            key={r}
            cx="200"
            cy="200"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.16 - i * 0.025}
            strokeWidth="1.5"
          />
        ))}
      </m.svg>

      <div
        className={`${contenedor} grid items-center gap-10 py-14 md:grid-cols-[1.15fr_0.85fr] md:gap-12 md:py-24`}
      >
        <m.div
          initial="oculto"
          animate="visible"
          variants={escalonado(0.1)}
          className="max-w-2xl"
        >
          <m.p variants={entradas.subir} className="mb-4 flex items-center gap-3 font-semibold">
            <span aria-hidden="true" className="h-1 w-10 rounded-full bg-brand-red" />
            Nosotros · desde el año {anio}
          </m.p>
          <m.h1
            id="titulo-nosotros"
            variants={entradas.subir}
            className="text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl"
          >
            Una empresa llanera que crece gracias a sus clientes
          </m.h1>
          <m.p variants={entradas.subir} className="mt-5 max-w-xl text-lg text-white md:text-xl">
            Productos químicos, de aseo y para piscinas, fabricados y distribuidos desde {ciudad}.
          </m.p>
        </m.div>

        <m.ul
          style={{ y: yTarjetas }}
          initial="oculto"
          animate="visible"
          variants={escalonado(0.12, 0.25)}
          className="grid gap-4"
        >
          <m.li
            variants={entradas.escalar}
            whileHover={{ y: -6 }}
            transition={resorte}
            className={`${vidrio} flex items-center gap-4 md:-ml-6`}
          >
            <CalendarDays aria-hidden="true" className="size-8 shrink-0" />
            <p>
              <span className="block text-5xl font-extrabold tabular-nums leading-none">
                {anios}
              </span>
              <span className="mt-1 block text-lg font-semibold">años en {ciudad}</span>
            </p>
          </m.li>
          <m.li
            variants={entradas.escalar}
            whileHover={{ y: -6 }}
            transition={resorte}
            className={`${vidrio} flex items-center gap-4 md:ml-8`}
          >
            <Factory aria-hidden="true" className="size-8 shrink-0" />
            <p className="text-lg font-bold">Fabricantes y distribuidores</p>
          </m.li>
          <m.li
            variants={entradas.escalar}
            whileHover={{ y: -6 }}
            transition={resorte}
            className={`${vidrio} flex items-center gap-4`}
          >
            <Building2 aria-hidden="true" className="size-8 shrink-0" />
            <p className="text-lg font-bold">Hogares, negocios e instituciones</p>
          </m.li>
        </m.ul>
      </div>
    </section>
  );
}
