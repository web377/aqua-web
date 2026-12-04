"use client";

import { getImageProps } from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { Banner, BannerDiseno, BannerImagen } from "@content/banners";
import { indiceAnterior, indiceSiguiente } from "@/lib/carrusel";
import { botonPrimario, botonSecundario, contenedor } from "./estilos";
import { ICONOS_LINEA, ICONO_POR_DEFECTO } from "./iconos-linea";

const INTERVALO_MS = 6000;

const botonControl =
  "inline-flex size-11 items-center justify-center rounded-full text-primary focus-visible:outline-primary";

// Suscripciones a valores del navegador sin useEffect+setState.
const suscribirMovimiento = (aviso: () => void) => {
  const consulta = window.matchMedia("(prefers-reduced-motion: reduce)");
  consulta.addEventListener("change", aviso);
  return () => consulta.removeEventListener("change", aviso);
};
const suscribirVisibilidad = (aviso: () => void) => {
  document.addEventListener("visibilitychange", aviso);
  return () => document.removeEventListener("visibilitychange", aviso);
};

// Carrusel con scroll-snap nativo (se desliza con el dedo y por teclado/botones
// con scrollTo). Avanza solo cada 6 s salvo que haya algo que lo detenga; sigue
// el patrón de carrusel de WAI-ARIA.
export function CarruselBanners({ banners }: { banners: Banner[] }) {
  const total = banners.length;
  const pista = useRef<HTMLDivElement>(null);
  const [actual, setActual] = useState(0);
  // null = sin decisión de la persona: avanza solo, salvo con "reducir
  // movimiento". Tras cualquier interacción manual queda en false y solo el
  // botón Reproducir lo reanuda.
  const [reproduciendo, setReproduciendo] = useState<boolean | null>(null);
  const [encima, setEncima] = useState(false);
  const [conFoco, setConFoco] = useState(false);

  const reducirMovimiento = useSyncExternalStore(
    suscribirMovimiento,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const pestanaVisible = useSyncExternalStore(
    suscribirVisibilidad,
    () => document.visibilityState === "visible",
    () => true,
  );

  const activo = reproduciendo ?? !reducirMovimiento;
  const avanzandoSolo = activo && !encima && !conFoco && pestanaVisible && total > 1;

  const irA = useCallback(
    (indice: number) => {
      const el = pista.current;
      if (!el) return;
      el.scrollTo({
        left: indice * el.clientWidth,
        behavior: reducirMovimiento ? "auto" : "smooth",
      });
    },
    [reducirMovimiento],
  );

  // La diapositiva actual es la que se ve al menos en un 60 %.
  useEffect(() => {
    const el = pista.current;
    if (!el) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) {
            setActual(Number((e.target as HTMLElement).dataset.indice));
          }
        }
      },
      { root: el, threshold: 0.6 },
    );
    el.querySelectorAll("[data-indice]").forEach((s) => observador.observe(s));
    return () => observador.disconnect();
  }, [total]);

  // Cada diapositiva se muestra INTERVALO_MS completos: el temporizador se
  // reinicia al cambiar de diapositiva.
  useEffect(() => {
    if (!avanzandoSolo) return;
    const id = window.setTimeout(
      () => irA(indiceSiguiente(actual, total)),
      INTERVALO_MS,
    );
    return () => window.clearTimeout(id);
  }, [avanzandoSolo, actual, total, irA]);

  // Interacción manual: se detiene el avance automático para siempre (hasta
  // que se pulse Reproducir).
  const manual = () => setReproduciendo(false);

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Banners principales"
      onMouseEnter={() => setEncima(true)}
      onMouseLeave={() => setEncima(false)}
      onFocus={() => setConFoco(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setConFoco(false);
      }}
    >
      {/* Mismo tamaño para los dos tipos: 1:1 en celular y 3:1 en escritorio. */}
      <div
        ref={pista}
        aria-live={avanzandoSolo ? "off" : "polite"}
        onTouchStart={manual}
        onWheel={(e) => {
          if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) manual();
        }}
        className="flex aspect-square snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:aspect-[3/1] [&::-webkit-scrollbar]:hidden"
      >
        {banners.map((banner, i) => (
          <div
            key={banner.id}
            role="group"
            aria-roledescription="diapositiva"
            // En los de imagen, el nombre lo da el alt del enlace.
            aria-label={
              banner.tipo === "imagen"
                ? `${i + 1} de ${total}`
                : `${i + 1} de ${total}: ${banner.titulo}`
            }
            data-indice={i}
            // Las que no se ven no reciben foco ni lectura de pantalla.
            inert={i !== actual}
            className="relative h-full min-w-full snap-center"
          >
            {banner.tipo === "imagen" ? (
              <SlideImagen banner={banner} prioritaria={i === 0} />
            ) : (
              <SlideDiseno banner={banner} />
            )}
          </div>
        ))}
      </div>

      {/* Franja debajo de la imagen: los controles nunca la tapan. En celular
          va sin márgenes para que quepan los botones de 44 px. */}
      {total > 1 && (
        <div className="mx-auto grid w-full max-w-7xl grid-cols-[1fr_auto_1fr] items-center py-1 md:px-6">
          <div className="flex justify-self-start">
            <button
              type="button"
              aria-label={activo ? "Pausar carrusel" : "Reproducir carrusel"}
              onClick={() => setReproduciendo(!activo)}
              className={botonControl}
            >
              {activo ? (
                <Pause aria-hidden="true" className="size-5" />
              ) : (
                <Play aria-hidden="true" className="size-5" />
              )}
            </button>
            <button
              type="button"
              aria-label="Banner anterior"
              onClick={() => {
                manual();
                irA(indiceAnterior(actual, total));
              }}
              className={botonControl}
            >
              <ChevronLeft aria-hidden="true" className="size-6" />
            </button>
          </div>
          <div className="flex">
            {banners.map((banner, i) => (
              <button
                key={banner.id}
                type="button"
                aria-label={`Ir al banner ${i + 1}`}
                aria-current={i === actual ? "true" : undefined}
                onClick={() => {
                  manual();
                  irA(i);
                }}
                className="inline-flex size-11 items-center justify-center"
              >
                {/* Activo = píldora llena y ancha; inactivo = círculo vacío.
                    Se distinguen por forma, no solo por color. */}
                <span
                  aria-hidden="true"
                  className={`h-3 rounded-full border-2 border-primary ${
                    i === actual ? "w-6 bg-primary" : "w-3 bg-white"
                  }`}
                />
              </button>
            ))}
          </div>
          <div className="justify-self-end">
            <button
              type="button"
              aria-label="Banner siguiente"
              onClick={() => {
                manual();
                irA(indiceSiguiente(actual, total));
              }}
              className={botonControl}
            >
              <ChevronRight aria-hidden="true" className="size-6" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

// Manchas suaves (radial-gradient, sin blur) que derivan despacio; solo
// transform, y se detienen con "reducir movimiento" (regla global).
const MANCHAS_PRIMARIO = [
  "-left-24 -top-24 size-[28rem] bg-[radial-gradient(closest-side,rgb(2_132_199/0.45),transparent)] animate-[flotar_18s_ease-in-out_infinite_alternate]",
  "-bottom-32 right-0 size-[32rem] bg-[radial-gradient(closest-side,rgb(255_255_255/0.12),transparent)] animate-[flotar_24s_ease-in-out_infinite_alternate] [animation-delay:-9s]",
];
const MANCHAS_SECUNDARIO = [
  "-left-24 -top-24 size-[28rem] bg-[radial-gradient(closest-side,rgb(2_132_199/0.22),transparent)] animate-[flotar_18s_ease-in-out_infinite_alternate]",
  "-bottom-32 right-0 size-[32rem] bg-[radial-gradient(closest-side,rgb(10_56_113/0.14),transparent)] animate-[flotar_24s_ease-in-out_infinite_alternate] [animation-delay:-9s]",
];

function SlideDiseno({ banner }: { banner: BannerDiseno }) {
  const oscuro = banner.tono === "primario";
  const Icono = banner.lineaSlug
    ? (ICONOS_LINEA[banner.lineaSlug] ?? ICONO_POR_DEFECTO)
    : null;
  const manchas = oscuro ? MANCHAS_PRIMARIO : MANCHAS_SECUNDARIO;

  return (
    <div
      className={`relative flex h-full w-full overflow-hidden ${
        oscuro
          ? "bg-linear-to-br from-primary via-primary to-[#0b4a96] text-white"
          : "bg-linear-to-br from-[#dff0fb] via-white to-neutral text-primary"
      }`}
    >
      {manchas.map((clases) => (
        <div
          key={clases}
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full ${clases}`}
        />
      ))}
      {Icono && (
        <Icono
          aria-hidden="true"
          className={`pointer-events-none absolute -right-6 bottom-16 size-48 md:right-16 md:top-1/2 md:bottom-auto md:size-72 md:-translate-y-1/2 ${
            oscuro ? "text-white/10" : "text-primary/10"
          }`}
        />
      )}
      {/* El contenido se alinea con el contenedor de la página. */}
      <div className={`${contenedor} relative flex flex-col justify-center py-8`}>
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">
          {banner.titulo}
        </h2>
        <p
          className={`mt-3 max-w-xl text-lg md:text-xl ${
            oscuro ? "text-white" : "text-gray-text"
          }`}
        >
          {banner.texto}
        </p>
        <div className="mt-6">
          {/* En el fondo oscuro el botón es blanco; en el claro, azul. */}
          <Link
            href={banner.cta.href}
            className={oscuro ? botonSecundario : botonPrimario}
          >
            {banner.cta.label}
          </Link>
        </div>
        {banner.nota && (
          <p className={`mt-3 text-xs ${oscuro ? "text-white/90" : "text-gray-text"}`}>
            {banner.nota}
          </p>
        )}
      </div>
    </div>
  );
}

function SlideImagen({
  banner,
  prioritaria,
}: {
  banner: BannerImagen;
  prioritaria: boolean;
}) {
  // Dos getImageProps dentro de <picture>: el navegador descarga solo la
  // imagen que corresponde al ancho de pantalla. El carrusel ocupa todo el
  // ancho, de ahí sizes="100vw". La prioridad se pide con loading y
  // fetchPriority porque `priority` está obsoleta desde Next 16.
  const comun = {
    alt: banner.alt,
    sizes: "100vw",
    loading: prioritaria ? ("eager" as const) : ("lazy" as const),
    fetchPriority: prioritaria ? ("high" as const) : undefined,
  };
  const {
    props: { srcSet: srcSetEscritorio },
  } = getImageProps({ ...comun, src: banner.desktop });
  const {
    props: { srcSet: srcSetCelular, ...img },
  } = getImageProps({ ...comun, src: banner.mobile });
  // Con getImageProps no sirve placeholder="blur" (nunca se quitaría), así que
  // la miniatura va de fondo y la imagen la tapa al llegar. Una por formato.
  const miniaturas = {
    "--miniatura-movil": `url("${banner.mobile.blurDataURL}")`,
    "--miniatura-escritorio": `url("${banner.desktop.blurDataURL}")`,
  } as CSSProperties;

  return (
    // El contorno de foco va hacia dentro: por fuera lo recortaría la pista.
    <Link
      href={banner.href}
      style={miniaturas}
      className="block h-full w-full bg-(image:--miniatura-movil) bg-cover focus-visible:-outline-offset-4 md:bg-(image:--miniatura-escritorio)"
    >
      <picture>
        <source media="(min-width: 768px)" srcSet={srcSetEscritorio} sizes="100vw" />
        <source media="(max-width: 767px)" srcSet={srcSetCelular} sizes="100vw" />
        <img {...img} alt={banner.alt} className="h-full w-full object-cover" />
      </picture>
    </Link>
  );
}
