// TEXTO PROVISIONAL: se arma solo con datos de content/business.ts y del
// catálogo, y se reemplaza cuando la clienta envíe su información. Mientras
// tanto no lleva cifras, certificaciones, premios, testimonios ni adjetivos de
// superioridad.

import type { Metadata } from "next";
import { canonica } from "@/lib/seo/sitio";
import Link from "next/link";
import { ArrowRight, BookOpen, MapPin, MessageCircle, Store, Truck, Waves } from "lucide-react";
import { business, mensajeServicioPiscinas, whatsappUrl } from "@content/business";
import { ActivarRevelado } from "@/components/inicio/ActivarRevelado";
import {
  botonBlanco,
  bloqueEnlazado,
  contenedor,
  elevarAlPasar,
  retraso,
  vidrioClaro,
  vidrioOscuro,
} from "@/components/inicio/estilos";
import { iconoDeLinea } from "@/components/inicio/iconos-linea";
import { Revelar } from "@/components/motion/Revelar";
import { EvolucionNosotros } from "@/components/nosotros/EvolucionNosotros";
import { HeroNosotros } from "@/components/nosotros/HeroNosotros";
import { Ola } from "@/components/nosotros/Ola";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";

const { address } = business;

export async function generateMetadata(): Promise<Metadata> {
  const { lineas } = await obtenerCatalogo();
  const nombres = lineas.map((l) => l.nombre.toLowerCase()).join(", ");
  return {
    title: "Nosotros",
    alternates: canonica("/nosotros"),
    description: `${business.tradeName} es una empresa de ${address.city} que desde el año ${business.foundedYear} vende ${nombres}.`,
  };
}

// Las cuatro etapas del local, de la más antigua a la actual.
const ETAPAS = [
  { src: "/nosotros/aqua-1.jpeg", etiqueta: "Nuestros inicios", descripcion: "Así empezó el local de Aqua." },
  { src: "/nosotros/aqua-2.jpeg", etiqueta: "Creciendo", descripcion: "Así se veía el local en esta etapa." },
  { src: "/nosotros/aqua-3.jpeg", etiqueta: "Seguimos creciendo", descripcion: "Así se veía el local en esta etapa." },
  { src: "/nosotros/aqua-4.webp", etiqueta: "Hoy", descripcion: "Así es el local hoy." },
].map((e) => ({ ...e, alt: `Local de ${business.tradeName}: ${e.etiqueta}` }));

// Botón con contorno blanco para fondos de color de marca.
const botonContorno =
  "pulsable inline-flex min-h-12 items-center justify-center rounded-full border-2 border-white px-6 text-center font-semibold text-white hover:bg-white/10 focus-visible:outline-white";

const tituloBloque = "mb-4 text-2xl font-bold tracking-tight text-primary";
const enlace =
  "inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-2 hover:no-underline";

export default async function PaginaNosotros() {
  const { lineas } = await obtenerCatalogo();

  return (
    <main id="contenido" className="flex-1">
      <ActivarRevelado />

      <HeroNosotros />

      <Ola fondo="bg-primary" relleno="text-secondary/10" />
      <EvolucionNosotros
        titulo="Así hemos crecido"
        intro="Crecemos gracias a la confianza de nuestros clientes."
        etapas={ETAPAS}
      />

      <Ola fondo="bg-secondary/10" relleno="text-primary" />
      <section
        aria-labelledby="titulo-video"
        className="relative isolate overflow-hidden bg-primary pb-12 pt-2 text-white md:pb-16"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-24 -z-10 size-[36rem] rounded-full bg-[radial-gradient(closest-side,rgb(2_132_199/0.5),transparent)]"
        />
        <div className={`${contenedor} grid items-center gap-8 lg:grid-cols-[3fr_2fr] lg:gap-12`}>
          <div className="lg:order-2">
            <Revelar>
              <h2
                id="titulo-video"
                className="acento mb-3 text-3xl font-extrabold tracking-tight text-white md:text-4xl"
              >
                Conoce Aqua
              </h2>
              <p className="mb-6 text-lg text-white">
                Productos para tu hogar, tu negocio y tu piscina, en {address.city}.
              </p>
            </Revelar>

            {lineas.length > 0 && (
              <ul aria-label="Líneas de producto" className="mb-8 flex flex-wrap gap-2">
                {lineas.map((linea, i) => {
                  const Icono = iconoDeLinea(linea.slug);
                  return (
                    <li key={linea.slug}>
                      <Revelar variante="escalar" demora={0.1 + i * 0.06}>
                        <Link
                          href={`/catalogo?linea=${linea.slug}`}
                          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 font-semibold text-white backdrop-blur-md hover:bg-white/20 focus-visible:outline-white"
                        >
                          <Icono aria-hidden="true" className="size-4 shrink-0" />
                          {linea.nombre}
                        </Link>
                      </Revelar>
                    </li>
                  );
                })}
              </ul>
            )}

            <Revelar demora={0.2} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link href="/catalogo" className={botonBlanco}>
                <BookOpen aria-hidden="true" className="mr-2 size-5" />
                Ver catálogo
              </Link>
              <a
                href={whatsappUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className={botonContorno}
              >
                <MessageCircle aria-hidden="true" className="mr-2 size-5" />
                Escríbenos por WhatsApp
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
              <a
                href={business.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={botonContorno}
              >
                <MapPin aria-hidden="true" className="mr-2 size-5" />
                Cómo llegar
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            </Revelar>
          </div>
          {/* En escritorio el video va a la izquierda; en el HTML va después del texto para que en celular el texto quede primero. */}
          <Revelar variante="escalar" className="relative lg:order-1">
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 translate-x-3 translate-y-3 rotate-2 rounded-3xl border border-white/20 bg-white/10 backdrop-blur-sm md:translate-x-5 md:translate-y-5"
            />
            {/* Proporción 16:9 reservada: no hay salto de diseño al cargar. */}
            <video
              controls
              playsInline
              preload="none"
              poster="/nosotros/aqua-video-portada.webp"
              aria-describedby="descripcion-video"
              className="aspect-video w-full rounded-3xl bg-ink shadow-[0_30px_60px_-30px_rgb(0_0_0/0.7)] ring-1 ring-white/20"
            >
              <source src="/nosotros/aqua-video.mp4" type="video/mp4" />
              Tu navegador no puede reproducir este video.
            </video>
            <p id="descripcion-video" className="sr-only">
              Video de presentación de {business.tradeName}: productos de aseo, químicos y para
              piscinas, redes sociales y ubicación del local en {address.city}.
            </p>
          </Revelar>

        </div>
      </section>
      <Ola fondo="bg-primary" relleno="text-white" />

      <div className={`${contenedor} pb-10 pt-4 md:pb-14`}>
      {lineas.length > 0 && (
        <section aria-labelledby="titulo-lineas" data-revelar className="mb-10">
          <h2 id="titulo-lineas" className={tituloBloque}>
            Qué encuentras en Aqua
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lineas.map((linea, i) => {
              const Icono = iconoDeLinea(linea.slug);
              return (
                <li key={linea.slug} data-revelar style={retraso(i)}>
                  <Link
                    href={`/catalogo?linea=${linea.slug}`}
                    className={`flex min-h-11 items-center gap-3 rounded-2xl border border-gray-line bg-white p-4 font-semibold text-primary ${bloqueEnlazado}`}
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.08]"
                    >
                      <Icono className="size-5" />
                    </span>
                    <span className="flex-1">{linea.nombre}</span>
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      </div>

      <Ola fondo="bg-white" relleno="text-secondary/10" />
      <section
        aria-labelledby="titulo-compra"
        className="relative isolate overflow-hidden bg-secondary/10 pb-14 pt-4 md:pb-20"
      >
        {/* Manchas de color detrás del vidrio: sin ellas el vidrio no se nota. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 top-0 -z-10 size-[30rem] rounded-full bg-[radial-gradient(closest-side,rgb(2_132_199/0.3),transparent)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-32 -z-10 size-[28rem] rounded-full bg-[radial-gradient(closest-side,rgb(10_56_113/0.2),transparent)]"
        />
        <div className={contenedor}>
          <Revelar>
            <h2 id="titulo-compra" className="acento mb-8 text-3xl font-extrabold tracking-tight text-primary md:text-4xl">
              Compra como prefieras
            </h2>
          </Revelar>
          <ul className="grid gap-4 lg:grid-cols-[1.2fr_1fr] lg:grid-rows-2 lg:gap-6">
            <li className="lg:row-span-2">
              <Revelar variante="escalar" className="h-full">
                <div className={`${vidrioClaro} ${elevarAlPasar} flex h-full flex-col gap-4 p-6 md:p-8`}>
                  <span
                    aria-hidden="true"
                    className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary text-white"
                  >
                    <Store className="size-7" />
                  </span>
                  <div>
                    <p className="text-2xl font-bold text-primary">En la tienda física</p>
                    <p className="mt-1 text-lg text-gray-text">
                      {address.street}, {address.city}.
                    </p>
                  </div>
                  <Link href="/contacto" className={`${enlace} mt-auto`}>
                    <MapPin aria-hidden="true" className="size-4" />
                    Cómo llegar y horarios
                  </Link>
                </div>
              </Revelar>
            </li>
            <li>
              <Revelar variante="escalar" demora={0.1} className="h-full">
                <div className={`${vidrioClaro} ${elevarAlPasar} flex h-full items-start gap-4 p-6`}>
                  <span
                    aria-hidden="true"
                    className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-white"
                  >
                    <Truck className="size-6" />
                  </span>
                  <div>
                    <p className="text-lg font-bold text-primary">En la tienda en línea</p>
                    <p className="text-gray-text">Con domicilio en {address.city}.</p>
                  </div>
                </div>
              </Revelar>
            </li>
            <li>
              <Revelar variante="escalar" demora={0.2} className="h-full">
                <div className={`${vidrioClaro} ${elevarAlPasar} flex h-full items-start gap-4 p-6`}>
                  <span
                    aria-hidden="true"
                    className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-white"
                  >
                    <MessageCircle className="size-6" />
                  </span>
                  <div>
                    <p className="text-lg font-bold text-primary">Envío a otras ciudades</p>
                    <p className="text-gray-text">Se coordina por WhatsApp.</p>
                  </div>
                </div>
              </Revelar>
            </li>
          </ul>
        </div>
      </section>

      <Ola fondo="bg-secondary/10" relleno="text-primary" />
      <section
        aria-labelledby="titulo-piscinas"
        className="relative isolate overflow-hidden bg-primary pb-14 pt-2 text-white md:pb-20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-40 -top-20 -z-10 size-[34rem] rounded-full bg-[radial-gradient(closest-side,rgb(2_132_199/0.5),transparent)]"
        />
        <div className={contenedor}>
          <Revelar variante="escalar">
            <div className={`${vidrioOscuro} p-6 md:p-10`}>
              <h2
                id="titulo-piscinas"
                className="mb-3 flex items-center gap-3 text-2xl font-extrabold tracking-tight md:text-3xl"
              >
                <Waves aria-hidden="true" className="size-7 shrink-0" />
                Servicio de piscinas
              </h2>
              <p className="mb-6 max-w-2xl text-lg text-white">{business.servicioPiscinas}.</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <a
                  href={whatsappUrl(mensajeServicioPiscinas)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={botonBlanco}
                >
                  Consultar por WhatsApp
                  <span className="sr-only"> (se abre en una pestaña nueva)</span>
                </a>
                <Link href="/catalogo" className={botonContorno}>
                  Ver productos
                </Link>
                <Link href="/contacto" className={botonContorno}>
                  Contacto
                </Link>
              </div>
            </div>
          </Revelar>
        </div>
      </section>
    </main>
  );
}
