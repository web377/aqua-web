import type { Metadata } from "next";
import { banners } from "@content/banners";
import { business } from "@content/business";
import { ActivarRevelado } from "@/components/inicio/ActivarRevelado";
import { CarruselBanners } from "@/components/inicio/CarruselBanners";
import { BeneficiosFranja } from "@/components/inicio/BeneficiosFranja";
import { LineasDeProducto } from "@/components/inicio/LineasDeProducto";
import { Portada } from "@/components/inicio/Portada";
import { SeccionProductos } from "@/components/inicio/SeccionProductos";
import { ServicioDePiscinas } from "@/components/inicio/ServicioDePiscinas";
import { TrayectoriaYVisitanos } from "@/components/inicio/TrayectoriaYVisitanos";
import {
  productosDestacados,
  productosRecienLlegados,
} from "@/lib/catalogo/inicio";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";

export const metadata: Metadata = {
  title: {
    absolute: "Aqua Suministros | Químicos, aseo y piscinas en Villavicencio",
  },
  description: `${business.tagline}. Compra en línea y recibe en Villavicencio.`,
};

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

export default async function Inicio() {
  // Una sola lectura del catálogo (ya en caché); conteos y listas se calculan aquí.
  const { lineas, productos } = await obtenerCatalogo();

  return (
    <main id="contenido" className="flex-1">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(datosDelNegocio()) }}
      />
      <ActivarRevelado />
      {/* Arriba de todo; la Portada (con el h1) sigue debajo siempre. */}
      {banners.length > 0 && <CarruselBanners banners={banners} />}
      <Portada lineas={lineas} productos={productos} />
      <BeneficiosFranja />
      <SeccionProductos
        id="destacados"
        titulo="Productos destacados"
        productos={productosDestacados(productos)}
        verTodosHref="/catalogo"
      />
      <LineasDeProducto lineas={lineas} productos={productos} />
      <SeccionProductos
        id="recien-llegados"
        titulo="Recién llegados a la tienda en línea"
        productos={productosRecienLlegados(productos)}
      />
      <ServicioDePiscinas productos={productos} />
      <TrayectoriaYVisitanos />
    </main>
  );
}
