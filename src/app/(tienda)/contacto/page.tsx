import type { Metadata } from "next";
import { canonica } from "@/lib/seo/sitio";
import type { LucideIcon } from "lucide-react";
import { AtSign, Clock, LifeBuoy, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { business, whatsappUrl } from "@content/business";
import { ActivarRevelado } from "@/components/inicio/ActivarRevelado";
import { botonPrimario, contenedor, retraso } from "@/components/inicio/estilos";
import { datosDelNegocio, jsonLd } from "@/lib/datos-negocio";
import { formatHorario } from "@/lib/format";

const { address } = business;

export const metadata: Metadata = {
  alternates: canonica("/contacto"),
  title: "Contacto",
  description: `${business.tradeName}: ${address.street}, ${address.city}. Escríbenos por WhatsApp, llámanos o visítanos.`,
};

const tarjeta =
  "rounded-2xl border border-gray-line bg-white p-6 shadow-suave md:p-8";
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
    <main id="contenido" className={`${contenedor} flex-1 py-8 md:py-12`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(datosDeContacto()) }}
      />
      <ActivarRevelado />
      <h1 className="acento mb-8 text-3xl font-bold tracking-tight text-primary md:text-4xl">
        Contacto
      </h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="titulo-escribenos" data-revelar className={tarjeta}>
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

        <section
          aria-labelledby="titulo-visitanos"
          data-revelar
          className={tarjeta}
          style={retraso(1)}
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

        <section
          aria-labelledby="titulo-reclamos"
          data-revelar
          className={`${tarjeta} lg:col-span-2`}
          style={retraso(2)}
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
      </div>
    </main>
  );
}
