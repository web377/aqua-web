import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { banners } from "@content/banners";
import { business, whatsappUrl, yearsInBusiness } from "@content/business";
import { CarruselBanners } from "@/components/inicio/CarruselBanners";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";
import { formatHora } from "@/lib/format";

export const metadata: Metadata = {
  title: {
    absolute: "Aqua Suministros | Químicos, aseo y piscinas en Villavicencio",
  },
  description: `${business.tagline}. Compra en línea y recibe en Villavicencio.`,
};

const contenedor = "mx-auto w-full max-w-7xl px-4";
const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-6 py-2 text-center font-semibold";
const enlaceSubrayado =
  "inline-flex min-h-11 items-center text-primary underline underline-offset-2 hover:no-underline";

// Mismo criterio que la ficha de producto: "<" escapado para que el JSON no
// pueda cerrar la etiqueta <script>.
function jsonLd(datos: unknown): string {
  return JSON.stringify(datos).replace(/</g, "\\u003c");
}

// Sin url, logo, image, priceRange ni aggregateRating: todavía no hay valores
// definitivos.
function datosDelNegocio() {
  const { address } = business;
  return {
    "@context": "https://schema.org",
    "@type": ["Store", "LocalBusiness"],
    name: business.tradeName,
    description: business.tagline,
    address: {
      "@type": "PostalAddress",
      streetAddress: address.street,
      addressLocality: address.city,
      addressRegion: address.region,
      addressCountry: address.country,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: business.geo.latitude,
      longitude: business.geo.longitude,
    },
    telephone: business.phone.e164,
    email: business.email,
    sameAs: [business.instagram.url],
    hasMap: business.googleMapsUrl,
    foundingDate: String(business.foundedYear),
    // Salen de business.openingHours; los días cerrados no se incluyen.
    openingHoursSpecification: business.openingHours.flatMap((horario) => {
      if (!horario.abre || !horario.cierra) return [];
      const dias = horario.dias.map((dia) => `https://schema.org/${dia}`);
      return [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: dias.length === 1 ? dias[0] : dias,
          opens: horario.abre,
          closes: horario.cierra,
        },
      ];
    }),
  };
}

export default function Inicio() {
  return (
    <main id="contenido" className="flex-1">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(datosDelNegocio()) }}
      />
      <Portada />
      <LineasDeProducto />
      <Trayectoria />
      <ServicioDePiscinas />
      <Visitanos />
    </main>
  );
}

function Portada() {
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
  return (
    <section className="bg-primary text-white">
      <div className={`${contenedor} py-14 sm:py-20`}>
        <h1 className="text-4xl font-bold sm:text-5xl">{business.tradeName}</h1>
        <p className="mt-4 max-w-2xl text-lg">
          {business.tagline} desde {business.foundedYear}.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/catalogo"
            className={`${boton} bg-white text-primary focus-visible:outline-white`}
          >
            Ver productos
          </Link>
          <a
            href={whatsappUrl("Hola, quiero información sobre sus productos.")}
            target="_blank"
            rel="noopener noreferrer"
            className={`${boton} border border-white text-white focus-visible:outline-white`}
          >
            Escríbenos por WhatsApp
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        </div>
      </div>
    </section>
  );
}

async function LineasDeProducto() {
  const { lineas, productos } = await obtenerCatalogo();
  return (
    <section aria-labelledby="lineas" className={`${contenedor} py-12`}>
      <h2 id="lineas" className="mb-6 text-2xl font-bold text-primary">
        Nuestras líneas de producto
      </h2>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {lineas.map((linea) => {
          const cantidad = productos.filter(
            (p) => p.linea.slug === linea.slug,
          ).length;
          return (
            <li key={linea.slug}>
              <Link
                href={`/catalogo?linea=${linea.slug}`}
                className="flex h-full min-h-11 flex-col justify-between gap-2 rounded-lg border border-gray-line bg-white p-4 hover:border-primary"
              >
                <h3 className="text-lg font-semibold text-primary">
                  {linea.nombre}
                </h3>
                <p className="text-sm text-gray-text">
                  {cantidad} {cantidad === 1 ? "producto" : "productos"}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

async function Trayectoria() {
  // Con Cache Components new Date() solo es válido dentro de un scope en
  // caché (yearsInBusiness() lo usa). Se renueva a diario.
  "use cache";
  cacheLife("days");
  const anios = yearsInBusiness();
  return (
    <section aria-label="Trayectoria" className="bg-neutral">
      <div className={`${contenedor} py-12 text-center`}>
        <p className="text-5xl font-bold text-primary sm:text-6xl">
          Desde {business.foundedYear}
        </p>
        <p className="mt-2 text-xl text-gray-text">
          {anios} {anios === 1 ? "año" : "años"} en {business.address.city}
        </p>
      </div>
    </section>
  );
}

function ServicioDePiscinas() {
  return (
    <section aria-labelledby="piscinas" className={`${contenedor} py-12`}>
      <h2 id="piscinas" className="mb-3 text-2xl font-bold text-primary">
        Servicio de piscinas
      </h2>
      <p className="mb-6 max-w-2xl text-lg">{business.servicioPiscinas}</p>
      <a
        href={whatsappUrl("Hola, quiero información sobre el servicio de piscinas.")}
        target="_blank"
        rel="noopener noreferrer"
        className={`${boton} bg-primary text-white focus-visible:outline-primary`}
      >
        Solicitar información por WhatsApp
        <span className="sr-only"> (se abre en una pestaña nueva)</span>
      </a>
    </section>
  );
}

function Visitanos() {
  const { address } = business;
  return (
    <section aria-labelledby="visitanos" className="bg-neutral">
      <div className={`${contenedor} py-12`}>
        <h2 id="visitanos" className="mb-6 text-2xl font-bold text-primary">
          Visítanos
        </h2>
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <p className="font-semibold">{business.tradeName}</p>
            <p className="mb-4">
              {address.street}, {address.city}, {address.region}
            </p>
            <ul>
              <li>
                <a href={`tel:${business.phone.e164}`} className={enlaceSubrayado}>
                  Teléfono: {business.phone.display}
                </a>
              </li>
              <li>
                <a
                  href={whatsappUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={enlaceSubrayado}
                >
                  WhatsApp de ventas: {business.salesWhatsapp.display}
                  <span className="sr-only"> (se abre en una pestaña nueva)</span>
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="mb-2 font-semibold">Horario</h3>
            <dl className="mb-6 space-y-2">
              {business.openingHours.map((dia) => (
                <div key={dia.label}>
                  <dt className="text-gray-text">{dia.label}</dt>
                  <dd className="font-semibold">
                    {dia.abre && dia.cierra
                      ? `${formatHora(dia.abre)} – ${formatHora(dia.cierra)}`
                      : "Cerrado"}
                  </dd>
                </div>
              ))}
            </dl>
            <a
              href={business.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${boton} border border-primary text-primary`}
            >
              Ver en Google Maps
              <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
