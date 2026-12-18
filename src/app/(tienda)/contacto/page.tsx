import type { Metadata } from "next";
import { canonica } from "@/lib/seo/sitio";
import type { LucideIcon } from "lucide-react";
import { AtSign, Clock, LifeBuoy, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { business, whatsappUrl } from "@content/business";
import { Revelar } from "@/components/motion/Revelar";
import { Ola } from "@/components/nosotros/Ola";
import {
  botonPrimario,
  contenedor,
  elevarAlPasar,
  vidrioClaro,
} from "@/components/inicio/estilos";
import { datosDelNegocio, jsonLd } from "@/lib/datos-negocio";
import { formatHorario } from "@/lib/format";

const { address } = business;

export const metadata: Metadata = {
  alternates: canonica("/contacto"),
  title: "Contacto",
  description: `${business.tradeName}: ${address.street}, ${address.city}. Escríbenos por WhatsApp, llámanos o visítanos.`,
};

const tarjeta = `${vidrioClaro} ${elevarAlPasar} h-full p-6 md:p-8`;
const enlace =
  "inline-flex min-h-11 items-center gap-3 font-semibold text-primary underline underline-offset-2 hover:no-underline";
const NOTA_PESTANA_NUEVA = <span className="sr-only"> (se abre en una pestaña nueva)</span>;

function Titulo({ id, icono: Icono, children }: { id: string; icono: LucideIcon; children: string }) {
  return (
    <h2 id={id} className="mb-5 flex items-center gap-3 text-2xl font-bold tracking-tight text-primary">
      <span
        aria-hidden="true"
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.08]"
      >
        <Icono className="size-5" />
      </span>
      {children}
    </h2>
  );
}

// ContactPage con el negocio como mainEntity. El @context va una sola vez, en
// el objeto de afuera.
function datosDeContacto() {
  const { "@context": contexto, ...negocio } = datosDelNegocio();
  return {
    "@context": contexto,
    "@type": "ContactPage",
    name: "Contacto",
    mainEntity: negocio,
  };
}

export default function PaginaContacto() {
  return (
    <main id="contenido" className="flex-1">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(datosDeContacto()) }}
      />
      {/* Franja de la marca con manchas de luz: misma familia visual que Nosotros. */}
      <section className="relative isolate overflow-hidden bg-primary text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-40 -top-40 -z-10 size-[34rem] rounded-full bg-[radial-gradient(closest-side,rgb(2_132_199/0.55),transparent)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -right-32 -z-10 size-[30rem] rounded-full bg-[radial-gradient(closest-side,rgb(2_132_199/0.35),transparent)]"
        />
        <div className={`${contenedor} py-12 md:py-16`}>
          <Revelar>
            <h1 className="acento text-4xl font-extrabold tracking-tight md:text-5xl">
              Contacto
            </h1>
            <p className="mt-4 max-w-xl text-lg text-white">
              Escríbenos por WhatsApp, llámanos o visítanos.
            </p>
          </Revelar>
        </div>
      </section>
      <Ola fondo="bg-primary" relleno="text-secondary/10" />

      <div className="relative isolate overflow-hidden bg-secondary/10 pb-14 pt-4 md:pb-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 top-10 -z-10 size-[28rem] rounded-full bg-[radial-gradient(closest-side,rgb(2_132_199/0.28),transparent)]"
        />
        <div className={`${contenedor} grid gap-6 lg:grid-cols-[1.1fr_0.9fr]`}>
          <Revelar variante="escalar" demora={0} className="h-full">
          <section aria-labelledby="titulo-escribenos" className={tarjeta}>
            <Titulo id="titulo-escribenos" icono={MessageCircle}>
              Escríbenos o llámanos
            </Titulo>
            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className={`${botonPrimario} mb-4 w-full sm:w-auto`}
            >
              Escribir por WhatsApp&nbsp;·&nbsp;
              <span className="whitespace-nowrap">{business.salesWhatsapp.display}</span>
              {NOTA_PESTANA_NUEVA}
            </a>
            <ul className="space-y-1">
              <li>
                <a href={`tel:${business.phone.e164}`} className={enlace}>
                  <Phone aria-hidden="true" className="size-5 shrink-0" />
                  Teléfono: {business.phone.display}
                </a>
              </li>
              <li>
                <a href={`mailto:${business.email}`} className={enlace}>
                  <Mail aria-hidden="true" className="size-5 shrink-0" />
                  {business.email}
                </a>
              </li>
              <li>
                <a
                  href={business.instagram.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={enlace}
                >
                  <AtSign aria-hidden="true" className="size-5 shrink-0" />
                  Instagram: @{business.instagram.handle}
                  {NOTA_PESTANA_NUEVA}
                </a>
              </li>
            </ul>
          </section>
          </Revelar>
          <Revelar variante="escalar" demora={0.1} className="h-full">
          <section
            aria-labelledby="titulo-visitanos"
            className={tarjeta}
          >
            <Titulo id="titulo-visitanos" icono={MapPin}>
              Visítanos
            </Titulo>
            <p className="font-semibold">{business.tradeName}</p>
            <p className="mb-2">
              {address.street}, {address.city}, {address.region}
            </p>
            <a
              href={business.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${enlace} mb-4`}
            >
              Cómo llegar
              {NOTA_PESTANA_NUEVA}
            </a>
            <h3 className="mb-2 flex items-center gap-2 font-semibold text-primary">
              <Clock aria-hidden="true" className="size-5" />
              Horarios
            </h3>
            <dl className="space-y-2">
              {business.openingHours.map((dia) => (
                <div key={dia.label} className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-gray-text">{dia.label}</dt>
                  <dd className="font-semibold">{formatHorario(dia)}</dd>
                </div>
              ))}
            </dl>
          </section>
          </Revelar>
          <Revelar variante="escalar" demora={0.2} className="lg:col-span-2">
          <section
            aria-labelledby="titulo-reclamos"
            className={tarjeta}
          >
            <Titulo id="titulo-reclamos" icono={LifeBuoy}>
              Atención de reclamos
            </Titulo>
            <p>
              {business.claimsOfficer} ·{" "}
              <a href={`mailto:${business.email}`} className={enlace}>
                {business.email}
              </a>
            </p>
          </section>
          </Revelar>
        </div>
      </div>
    </main>
  );
}
