// TEXTO PROVISIONAL: se arma solo con datos de content/business.ts y del
// catálogo, y se reemplaza cuando la clienta envíe su información. Mientras
// tanto no lleva cifras, certificaciones, premios, testimonios ni adjetivos de
// superioridad.

import type { Metadata } from "next";
import { canonica } from "@/lib/seo/sitio";
import Link from "next/link";
import { ArrowRight, MapPin, MessageCircle, Store, Truck, Waves } from "lucide-react";
import { business, mensajeServicioPiscinas, whatsappUrl } from "@content/business";
import { ActivarRevelado } from "@/components/inicio/ActivarRevelado";
import {
  botonPrimario,
  botonSecundario,
  bloqueEnlazado,
  contenedor,
  retraso,
} from "@/components/inicio/estilos";
import { iconoDeLinea } from "@/components/inicio/iconos-linea";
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

const tarjeta =
  "rounded-2xl border border-gray-line bg-white p-6 shadow-suave md:p-8";
const tituloBloque = "mb-4 text-2xl font-bold tracking-tight text-primary";
const enlace =
  "inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-2 hover:no-underline";

export default async function PaginaNosotros() {
  const { lineas } = await obtenerCatalogo();

  return (
    <main id="contenido" className={`${contenedor} flex-1 py-8 md:py-12`}>
      <ActivarRevelado />

      <section data-revelar className="mb-10 max-w-3xl">
        <h1 className="acento mb-4 text-3xl font-bold tracking-tight text-primary md:text-4xl">
          Nosotros
        </h1>
        <p className="text-lg text-gray-text">
          {business.tradeName} es una empresa de {address.city} que desde el año{" "}
          {business.foundedYear} vende productos químicos, de aseo y para piscinas
          para hogares, negocios e instituciones.
        </p>
      </section>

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

      <section
        aria-labelledby="titulo-compra"
        data-revelar
        className={`${tarjeta} mb-10`}
      >
        <h2 id="titulo-compra" className={tituloBloque}>
          Compra como prefieras
        </h2>
        <ul className="space-y-4">
          <li className="flex items-start gap-3">
            <Store aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
            <div>
              <p className="font-semibold">En la tienda física</p>
              <p className="text-gray-text">
                {address.street}, {address.city}.
              </p>
              <Link href="/contacto" className={enlace}>
                <MapPin aria-hidden="true" className="size-4" />
                Cómo llegar y horarios
              </Link>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <Truck aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
            <div>
              <p className="font-semibold">En la tienda en línea</p>
              <p className="text-gray-text">Con domicilio en {address.city}.</p>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <MessageCircle aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
            <div>
              <p className="font-semibold">Envío a otras ciudades</p>
              <p className="text-gray-text">Se coordina por WhatsApp.</p>
            </div>
          </li>
        </ul>
      </section>

      <section
        aria-labelledby="titulo-piscinas"
        data-revelar
        className={`${tarjeta} mb-10`}
      >
        <h2
          id="titulo-piscinas"
          className="mb-3 flex items-center gap-3 text-2xl font-bold tracking-tight text-primary"
        >
          <Waves aria-hidden="true" className="size-6 shrink-0" />
          Servicio de piscinas
        </h2>
        <p className="mb-5 max-w-2xl text-lg text-gray-text">{business.servicioPiscinas}.</p>
        <a
          href={whatsappUrl(mensajeServicioPiscinas)}
          target="_blank"
          rel="noopener noreferrer"
          className={botonPrimario}
        >
          Consultar por WhatsApp
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
      </section>

      <div data-revelar className="flex flex-wrap gap-3">
        <Link href="/catalogo" className={botonPrimario}>
          Ver productos
        </Link>
        <Link href="/contacto" className={botonSecundario}>
          Contacto
        </Link>
      </div>
    </main>
  );
}
