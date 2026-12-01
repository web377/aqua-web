import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { banners } from "@content/banners";
import { business, whatsappUrl } from "@content/business";
import { CarruselBanners } from "@/components/inicio/CarruselBanners";
import { contarPorLinea } from "@/lib/catalogo/inicio";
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

// Los cuatro accesos del mosaico, en este orden. El primero ocupa dos filas.
const LINEAS_DEL_MOSAICO = [
  { slug: "piscinas-y-accesorios", tinte: "bg-primary/[0.10]" },
  { slug: "aseo-hogar-e-institucional", tinte: "bg-secondary/[0.12]" },
  { slug: "quimicos-y-materias-primas", tinte: "bg-secondary/[0.12]" },
  { slug: "aromas-y-esencias", tinte: "bg-primary/[0.10]" },
] as const;

export function Portada({
  lineas,
  productos,
}: {
  lineas: Linea[];
  productos: Producto[];
}) {
  if (banners.length > 0) {
    return (
      <>
        {/* El h1 con el nombre del negocio existe aunque el carrusel ya
            muestre los banners. */}
        <h1 className="sr-only">{business.tradeName}</h1>
        <CarruselBanners banners={banners} />
      </>
    );
  }

  const accesos = LINEAS_DEL_MOSAICO.flatMap(({ slug, tinte }) => {
    const linea = lineas.find((l) => l.slug === slug);
    return linea
      ? [{ linea, tinte, cantidad: contarPorLinea(productos, slug) }]
      : [];
  });

  return (
    <section className="relative overflow-hidden bg-neutral">
      {/* Forma decorativa: solo adorno. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 400"
        className="pointer-events-none absolute -right-32 -top-32 size-[32rem] text-primary/[0.06] md:size-[44rem]"
      >
        <circle cx="200" cy="200" r="200" fill="currentColor" />
      </svg>

      <div
        className={`${contenedor} relative grid gap-10 py-12 md:py-16 lg:grid-cols-2 lg:items-center lg:gap-12`}
      >
        <div className="aparecer">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary/[0.08] px-3 py-1 text-sm font-semibold text-primary">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-brand-red"
            />
            Villavicencio · desde {business.foundedYear}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-primary lg:text-5xl">
            Químicos, aseo y piscinas con domicilio en Villavicencio
          </h1>
          <p className="mt-4 max-w-xl text-lg text-gray-text">
            Compra en línea los productos de {business.tradeName} y recíbelos en
            tu casa o negocio. Domicilio gratis por compras desde{" "}
            {formatCOP(150000)}.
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

        {accesos.length > 0 && (
          <ul className="grid gap-4 md:grid-cols-2 md:grid-rows-2">
            {accesos.map(({ linea, tinte, cantidad }, i) => {
              const Icono = iconoDeLinea(linea.slug);
              return (
                <li
                  key={linea.slug}
                  // El primero ocupa dos filas y el último, el ancho completo:
                  // cuatro accesos de alturas distintas.
                  className={`aparecer ${
                    i === 0
                      ? "md:row-span-2"
                      : i === accesos.length - 1 && accesos.length === 4
                        ? "md:col-span-2"
                        : ""
                  }`}
                  style={retraso(i + 1)}
                >
                  <Link
                    href={`/catalogo?linea=${linea.slug}`}
                    className={`group flex h-full min-h-32 flex-col justify-between gap-6 rounded-2xl p-5 ${tinte} ${bloqueEnlazado} ${
                      i === 0 ? "md:min-h-64" : ""
                    }`}
                  >
                    <span className="inline-flex size-11 items-center justify-center rounded-xl bg-white text-primary">
                      <Icono aria-hidden="true" className="size-6" />
                    </span>
                    <span>
                      <span className="block text-lg font-semibold text-primary">
                        {linea.nombre}
                      </span>
                      <span className="flex items-center justify-between gap-2 text-sm text-gray-text">
                        {cantidad} {cantidad === 1 ? "producto" : "productos"}
                        <ArrowRight aria-hidden="true" className="size-4 text-primary" />
                      </span>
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
