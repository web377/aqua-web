// Datos estructurados de schema.org. Sin brand, valoraciones ni reseñas: no hay
// datos reales de eso. Sin foto no hay "image" y sin precios no hay "offers".
// Imports relativos porque vitest no resuelve los alias.

import { urlFoto } from "../imagenes/url";
import { urlDelSitio } from "../seo/sitio";
import type { Producto, Variante } from "./tipos";

const disponibilidad = (disponible: boolean) =>
  disponible ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";

export function datosEstructurados(producto: Producto, variante: Variante) {
  const conPrecio = producto.variantes.filter(
    (v): v is Variante & { precioCop: number } => v.precioCop !== null,
  );
  const foto = urlFoto(producto.imagenPath);
  const url = urlDelSitio(`/producto/${producto.slug}`);
  const datos: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: producto.nombre,
    ...(url ? { url } : {}),
    ...(foto ? { image: foto } : {}),
    ...(producto.descripcion ? { description: producto.descripcion } : {}),
    sku: variante.codigo,
    category: producto.linea.nombre,
  };
  // Una oferta con su precio por presentación; si hay varias, van agrupadas.
  const ofertas = conPrecio.map((v) => ({
    "@type": "Offer",
    sku: v.codigo,
    name: [v.presentacion, v.aroma].filter(Boolean).join(" · "),
    price: v.precioCop,
    priceCurrency: "COP",
    availability: disponibilidad(v.disponible),
    ...(url ? { url: `${url}?v=${encodeURIComponent(v.codigo)}` } : {}),
  }));
  if (ofertas.length === 1) {
    datos.offers = ofertas[0];
  } else if (ofertas.length > 1) {
    const precios = conPrecio.map((v) => v.precioCop);
    datos.offers = {
      "@type": "AggregateOffer",
      priceCurrency: "COP",
      lowPrice: Math.min(...precios),
      highPrice: Math.max(...precios),
      offerCount: ofertas.length,
      availability: disponibilidad(conPrecio.some((v) => v.disponible)),
      offers: ofertas,
    };
  }
  return datos;
}

/** BreadcrumbList con la ruta desde el inicio. */
export function migasDePan(pasos: { nombre: string; ruta: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ nombre: "Inicio", ruta: "/" }, ...pasos].map((paso, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: paso.nombre,
      item: urlDelSitio(paso.ruta) ?? paso.ruta,
    })),
  };
}
