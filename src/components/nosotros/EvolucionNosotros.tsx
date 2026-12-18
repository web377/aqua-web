"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useInView, useReducedMotion, useScroll, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { contenedor } from "@/components/inicio/estilos";
import { indiceAnterior, indiceSiguiente } from "@/lib/carrusel";
import { duraciones, easings, entradas } from "@/lib/motion/presets";

export type EtapaEvolucion = {
  src: string;
  etiqueta: string;
  alt: string;
  descripcion: string;
};

/** Cada etapa se muestra este tiempo antes de pasar a la siguiente. */
const DURACION_MS = 6000;

const botonVidrio =
  "inline-flex size-11 items-center justify-center rounded-full text-white hover:bg-white/20 focus-visible:outline-white";

const suscribirVisibilidad = (aviso: () => void) => {
  document.addEventListener("visibilitychange", aviso);
  return () => document.removeEventListener("visibilitychange", aviso);
};

// Franja "Así hemos crecido" en zigzag: texto y línea de tiempo vertical a la
// izquierda, escena cinematográfica a la derecha (en celular se apilan con el
// texto primero). Línea de tiempo y escena comparten el estado: la etapa
// activa se destaca, su barra se llena mientras corre el carrusel y el texto
// cambia con ella. El carrusel avanza solo y se detiene con "reducir
// movimiento", al pasar el mouse, al tener el foco dentro, con la pestaña
// oculta o fuera de pantalla; además tiene botón de pausa.
export function EvolucionNosotros({
  titulo,
  intro,
  etapas,
}: {
  titulo: string;
  intro: string;
  etapas: EtapaEvolucion[];
}) {
  const total = etapas.length;
  const seccion = useRef<HTMLElement>(null);
  const [actual, setActual] = useState(0);
  // null = sin decisión de la persona: avanza sola, salvo con "reducir movimiento".
  const [reproduciendo, setReproduciendo] = useState<boolean | null>(null);
  const [encima, setEncima] = useState(false);
  const [conFoco, setConFoco] = useState(false);

  const reducirMovimiento = useReducedMotion() ?? false;
  const enPantalla = useInView(seccion, { amount: 0.3 });
  const pestanaVisible = useSyncExternalStore(
    suscribirVisibilidad,
    () => document.visibilityState === "visible",
    () => true,
  );

  const quiereReproducir = reproduciendo ?? !reducirMovimiento;
  const avanzando =
    quiereReproducir && !encima && !conFoco && pestanaVisible && enPantalla && total > 1;

  // Cada etapa se muestra completa: el temporizador se reinicia al cambiar.
  useEffect(() => {
    if (!avanzando) return;
    const id = window.setTimeout(
      () => setActual((a) => indiceSiguiente(a, total)),
      DURACION_MS,
    );
    return () => window.clearTimeout(id);
  }, [avanzando, actual, total]);

  // Capas de fondo con parallax: se mueven distinto al bajar (solo transform).
  const { scrollYProgress } = useScroll({ target: seccion, offset: ["start end", "end start"] });
  const recorrido = reducirMovimiento ? 0 : 1;
  const yMarco = useTransform(scrollYProgress, [0, 1], [40 * recorrido, -40 * recorrido]);
  const yMancha = useTransform(scrollYProgress, [0, 1], [-60 * recorrido, 60 * recorrido]);

  const etapaActual = etapas[actual];

  return (
    <section
      ref={seccion}
      aria-labelledby="titulo-historia"
      className="relative isolate overflow-hidden bg-secondary/10 pb-16 pt-6 md:pb-24"
    >
      <m.div
        aria-hidden="true"
        style={{ y: yMancha }}
        className="pointer-events-none absolute -left-32 top-10 -z-10 size-[30rem] rounded-full bg-[radial-gradient(closest-side,rgb(2_132_199/0.22),transparent)]"
      />

      <div
        className={`${contenedor} grid items-center gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16`}
        onMouseEnter={() => setEncima(true)}
        onMouseLeave={() => setEncima(false)}
        onFocus={() => setConFoco(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setConFoco(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setActual((a) => indiceSiguiente(a, total));
          else if (e.key === "ArrowLeft") setActual((a) => indiceAnterior(a, total));
        }}
      >
        {/* Columna de texto: primero en celular. */}
        <m.div
          initial="oculto"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={entradas.subir}
        >
          <h2
            id="titulo-historia"
            className="acento mb-4 text-3xl font-extrabold tracking-tight text-primary md:text-4xl"
          >
            {titulo}
          </h2>
          <p className="mb-8 max-w-md text-lg text-gray-text">{intro}</p>

          {/* Texto de la etapa activa: cambia con un deslizamiento suave. */}
          <div className="mb-6 min-h-24 rounded-3xl border border-white/70 bg-white/60 p-5 shadow-suave backdrop-blur-md">
            <m.div
              key={actual}
              initial={{ y: 12 }}
              animate={{ y: 0 }}
              transition={{ duration: duraciones.media, ease: easings.salida }}
            >
              <p className="text-sm font-semibold tabular-nums text-gray-text">
                Etapa {actual + 1} de {total}
              </p>
              <p className="text-2xl font-bold leading-tight text-primary">
                {etapaActual.etiqueta}
              </p>
              <p className="mt-1 text-gray-text">{etapaActual.descripcion}</p>
            </m.div>
          </div>

          {/* Línea de tiempo vertical: cada etapa es un botón. */}
          <ol aria-label="Etapas" className="grid gap-1">
            {etapas.map((etapa, i) => {
              const activa = i === actual;
              return (
                <li key={etapa.etiqueta}>
                  <button
                    type="button"
                    aria-label={`Ir a la etapa ${i + 1}: ${etapa.etiqueta}`}
                    aria-current={activa ? "step" : undefined}
                    onClick={() => setActual(i)}
                    className={`flex min-h-14 w-full items-stretch gap-4 rounded-2xl px-3 text-left focus-visible:outline-primary ${
                      activa ? "bg-white shadow-suave" : "hover:bg-white/60"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="my-2 block w-1.5 shrink-0 overflow-hidden rounded-full bg-primary/20"
                    >
                      {i < actual ? (
                        <span className="block h-full w-full rounded-full bg-primary" />
                      ) : activa ? (
                        <m.span
                          // Al cambiar de etapa o de estado, la barra vuelve a empezar.
                          key={`${actual}-${avanzando}`}
                          initial={{ scaleY: avanzando ? 0 : 1 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            duration: avanzando ? DURACION_MS / 1000 : 0,
                            ease: easings.lineal,
                          }}
                          className="block h-full w-full origin-top rounded-full bg-primary"
                        />
                      ) : null}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex items-center gap-3 py-2 ${
                        activa ? "font-bold text-primary" : "font-semibold text-gray-text"
                      }`}
                    >
                      <span className="tabular-nums">{i + 1}</span>
                      {etapa.etiqueta}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </m.div>

        {/* Columna del carrusel. */}
        <div className="relative">
          {/* Marco de color detrás, desfasado: da capas y se mueve con el scroll. */}
          <m.div
            aria-hidden="true"
            style={{ y: yMarco }}
            className="absolute -bottom-4 -right-3 -z-10 h-full w-full rounded-[2rem] bg-primary/15 md:-bottom-6 md:-right-6"
          />
          <m.div
            initial="oculto"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            variants={entradas.escalar}
            role="group"
            aria-roledescription="carrusel"
            aria-label="Evolución del local de Aqua"
          >
            {/* Proporción reservada: no hay salto de diseño mientras cargan las fotos. */}
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-primary shadow-[0_30px_60px_-30px_rgb(10_56_113/0.6)] ring-1 ring-primary/20">
              {etapas.map((etapa, i) => {
                const activa = i === actual;
                return (
                  <m.div
                    key={etapa.etiqueta}
                    role="group"
                    aria-roledescription="diapositiva"
                    aria-label={`Etapa ${i + 1} de ${total}`}
                    // Las que no se ven no reciben foco ni lectura de pantalla.
                    inert={!activa}
                    initial={false}
                    animate={{ opacity: activa ? 1 : 0 }}
                    transition={{ duration: duraciones.lenta, ease: "easeInOut" }}
                    className="absolute inset-0"
                  >
                    {/* Capa 1: la misma foto desenfocada (solo es color): la foto vertical
                        de baja resolución nunca se estira ni deja bandas. */}
                    <Image
                      src={etapa.src}
                      alt=""
                      fill
                      sizes="320px"
                      quality={30}
                      aria-hidden="true"
                      className="scale-125 object-cover opacity-80 blur-2xl"
                    />
                    <div aria-hidden="true" className="absolute inset-0 bg-primary/40" />
                    {/* Capa 2: la foto entera, sin recortar, con un acercamiento lento. */}
                    <m.div
                      initial={false}
                      animate={{ scale: activa && avanzando ? 1.06 : 1 }}
                      transition={{
                        duration: activa && avanzando ? DURACION_MS / 1000 + 1 : duraciones.media,
                        ease: easings.lineal,
                      }}
                      className="absolute inset-4 md:inset-6"
                    >
                      <Image
                        src={etapa.src}
                        alt={etapa.alt}
                        fill
                        sizes="(min-width: 1024px) 700px, 100vw"
                        className="object-contain drop-shadow-[0_24px_32px_rgb(0_0_0/0.45)]"
                      />
                    </m.div>
                    {/* Capa 3: vidrio con la etapa. */}
                    <m.div
                      initial={false}
                      animate={{ y: activa ? 0 : 12 }}
                      transition={{ duration: duraciones.media, ease: easings.salida }}
                      className="absolute left-4 top-4 rounded-2xl border border-white/25 bg-primary/70 px-4 py-2 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] backdrop-blur-md md:left-6 md:top-6"
                    >
                      <p className="text-sm font-semibold tabular-nums">
                        Etapa {i + 1} de {total}
                      </p>
                      <p className="text-lg font-bold leading-tight">{etapa.etiqueta}</p>
                    </m.div>
                  </m.div>
                );
              })}

              {/* Controles en vidrio sobre la escena. */}
              <div className="absolute bottom-4 right-4 flex items-center gap-1 rounded-full border border-white/25 bg-primary/70 p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] backdrop-blur-md md:bottom-6 md:right-6">
                <button
                  type="button"
                  aria-label="Etapa anterior"
                  onClick={() => setActual((a) => indiceAnterior(a, total))}
                  className={botonVidrio}
                >
                  <ChevronLeft aria-hidden="true" className="size-6" />
                </button>
                <button
                  type="button"
                  aria-label={quiereReproducir ? "Pausar el carrusel" : "Reproducir el carrusel"}
                  onClick={() => setReproduciendo(!quiereReproducir)}
                  className={botonVidrio}
                >
                  {quiereReproducir ? (
                    <Pause aria-hidden="true" className="size-5" />
                  ) : (
                    <Play aria-hidden="true" className="size-5" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Etapa siguiente"
                  onClick={() => setActual((a) => indiceSiguiente(a, total))}
                  className={botonVidrio}
                >
                  <ChevronRight aria-hidden="true" className="size-6" />
                </button>
              </div>
            </div>
          </m.div>
        </div>
      </div>

      {/* Anuncio para lector de pantalla solo cuando no avanza sola. */}
      <p aria-live="polite" className="sr-only">
        {avanzando ? "" : `Etapa ${actual + 1} de ${total}: ${etapaActual.etiqueta}`}
      </p>
    </section>
  );
}
