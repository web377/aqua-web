import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { business, whatsappUrl } from "@content/business";
import { contarPorLinea, nombresDeLinea } from "@/lib/catalogo/inicio";
import type { Linea, Producto } from "@/lib/catalogo/tipos";
import { formatCOP } from "@/lib/format";
import { iconoDeLinea } from "./iconos-linea";
import {
  botonPrimario,
  botonSecundario,
  bloqueEnlazado,
  contenedor,
  retraso,
} from "./estilos";

// Mosaico de 4 accesos. Desde 768 px ocupa una grilla de 2 columnas y 3 filas
// con posiciones explícitas (Piscinas alta a la izquierda, Aseo y Químicos a la
// derecha, Aromas a lo ancho abajo): ninguna celda queda vacía. Por debajo de
// 768 px son 4 tarjetas compactas iguales en 2 columnas.
const MOSAICO = [
  {
    slug: "piscinas-y-accesorios",
    sitio: "md:col-start-1 md:row-start-1 md:row-span-2",
    grande: true,
  },
  { slug: "aseo-hogar-e-institucional", sitio: "md:col-start-2 md:row-start-1" },
  { slug: "quimicos-y-materias-primas", sitio: "md:col-start-2 md:row-start-2" },
  {
    slug: "aromas-y-esencias",
    sitio: "md:col-span-2 md:row-start-3",
    horizontal: true,
  },
] as const;

// Entrada de cada acceso al cargar: alternan lado y escala.
const ENTRADA_ACCESO = ["aparecer-derecha", "aparecer-escala", "aparecer-derecha", "aparecer-escala"];

// Manchas de fondo: radial-gradient (sin filter: blur, que pesa en celular) con
// opacidad máxima 0.18. Cada una deriva con su propia duración y desfase.
const MANCHAS = [
  "-left-24 -top-24 size-[32rem] bg-[radial-gradient(closest-side,rgb(10_56_113/0.18),transparent)] animate-[flotar_18s_ease-in-out_infinite_alternate]",
  "-right-32 top-8 size-[36rem] bg-[radial-gradient(closest-side,rgb(2_132_199/0.18),transparent)] animate-[flotar_22s_ease-in-out_infinite_alternate] [animation-delay:-7s]",
  "-bottom-24 left-1/3 size-[24rem] bg-[radial-gradient(closest-side,rgb(2_132_199/0.14),transparent)] animate-[flotar_26s_ease-in-out_infinite_alternate] [animation-delay:-13s]",
];

export function Portada({
  lineas,
  productos,
}: {
  lineas: Linea[];
  productos: Producto[];
}) {
  const accesos = MOSAICO.flatMap((acceso) => {
    const linea = lineas.find((l) => l.slug === acceso.slug);
    return linea
      ? [
          {
            ...acceso,
            linea,
            cantidad: contarPorLinea(productos, acceso.slug),
            nombres: nombresDeLinea(productos, acceso.slug, 3),
          },
        ]
      : [];
  });

  return (
    <section className="relative overflow-hidden bg-linear-to-b from-secondary/15 to-primary/5">
      {MANCHAS.map((clases) => (
        <div
          key={clases}
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full ${clases}`}
        />
      ))}

      <div
        className={`${contenedor} relative grid gap-10 py-12 md:py-16 lg:grid-cols-2 lg:items-center lg:gap-12`}
      >
        <div className="aparecer-izquierda">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary/[0.08] px-3 py-1 text-sm font-semibold text-primary">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-brand-red"
            />
            Villavicencio · desde el año {business.foundedYear}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-primary lg:text-5xl">
            Químicos, aseo y piscinas con domicilio en Villavicencio
          </h1>
          <p className="mt-4 max-w-xl text-lg text-gray-text">
            Compra en línea los productos de {business.tradeName} y recíbelos en
            tu casa o negocio. Domicilio gratis por compras desde{" "}
            {formatCOP(business.domicilioGratisDesde)} (
            {/* Mismo destino que la barra superior: la sección de domicilios de los términos. */}
            <Link
              href="/legal/terminos#domicilios-en-villavicencio"
              className="underline underline-offset-2 hover:no-underline"
            >
              aplican términos y condiciones
            </Link>
            ).
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/catalogo" className={botonPrimario}>
              Ver productos
            </Link>
            <a
              href={whatsappUrl("Hola, quiero información sobre sus productos.")}
              target="_blank"
              rel="noopener noreferrer"
              className={botonSecundario}
            >
              Escríbenos por WhatsApp
              <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          </div>
        </div>

        {accesos.length === MOSAICO.length && (
          <ul className="grid grid-cols-2 gap-3 md:gap-4">
            {accesos.map((acceso, i) => {
              const Icono = iconoDeLinea(acceso.linea.slug);
              const grande = "grande" in acceso;
              const horizontal = "horizontal" in acceso;
              return (
                <li
                  key={acceso.linea.slug}
                  className={`${ENTRADA_ACCESO[i % ENTRADA_ACCESO.length]} ${acceso.sitio}`}
                  style={retraso(i + 1)}
                >
                  {/* Vidrio: blanco translúcido, desenfoque, borde claro y
                      reflejo de 1 px arriba. */}
                  <Link
                    href={`/catalogo?linea=${acceso.linea.slug}`}
                    className={`group flex h-full flex-col justify-between gap-4 rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur-md inset-shadow-[0_1px_0_rgb(255_255_255/0.7)] motion-safe:active:scale-[0.98] md:p-5 ${bloqueEnlazado} ${
                      horizontal ? "md:flex-row md:items-center md:justify-start md:gap-5" : ""
                    }`}
                  >
                    <span
                      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-suave ${
                        grande ? "size-12 md:size-16" : "size-10 md:size-12"
                      }`}
                    >
                      <Icono
                        aria-hidden="true"
                        className={grande ? "size-6 md:size-8" : "size-5 md:size-6"}
                      />
                    </span>
                    <span className="block">
                      <span className="block text-base font-semibold text-primary md:text-lg">
                        {acceso.linea.nombre}
                      </span>
                      <span className="flex items-center gap-2 text-sm text-gray-text">
                        {acceso.cantidad}{" "}
                        {acceso.cantidad === 1 ? "producto" : "productos"}
                        <ArrowRight aria-hidden="true" className="size-4 text-primary" />
                      </span>
                      {/* Lo que justifica el tamaño de la tarjeta grande: tres
                          productos reales de la línea (solo desde 768 px). */}
                      {grande && acceso.nombres.length > 0 && (
                        <span className="mt-3 hidden space-y-1 text-sm text-ink md:block">
                          {acceso.nombres.map((nombre) => (
                            <span key={nombre} className="flex items-start gap-2">
                              <span
                                aria-hidden="true"
                                className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
                              />
                              {nombre}
                            </span>
                          ))}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
