// Datos estructurados (schema.org) del negocio, compartidos por el inicio y la
// página de contacto. Import relativo para poder probarlo con vitest.

import { business } from "../../content/business";
import { urlDelSitio } from "./seo/sitio";

// Mismo criterio que la ficha de producto: "<" escapado para que el JSON no
// pueda cerrar la etiqueta <script>.
export function jsonLd(datos: unknown): string {
  return JSON.stringify(datos).replace(/</g, "\\u003c");
}

// url, logo e image solo si hay SITE_URL. Sin priceRange ni aggregateRating:
// todavía no hay valores definitivos.
export function datosDelNegocio() {
  const { address } = business;
  const url = urlDelSitio("/");
  const logo = urlDelSitio("/brand/logo-aqua-header.png");
  return {
    "@context": "https://schema.org",
    "@type": ["Store", "LocalBusiness"],
    name: business.tradeName,
    description: business.tagline,
    ...(url && logo ? { url, logo, image: logo } : {}),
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
