// Datos estructurados de schema.org. Sin brand, valoraciones ni reseñas: no hay
// datos reales de eso. Sin foto no hay "image" y sin precios no hay "offers".
// Imports relativos porque vitest no resuelve los alias.

import { urlFoto } from "../imagenes/url";
import type { Producto, Variante } from "./tipos";

export function datosEstructurados(producto: Producto, variante: Variante) {
  const conPrecio = producto.variantes.filter(
    (v): v is Variante & { precioCop: number } => v.precioCop !== null,
  );
  const foto = urlFoto(producto.imagenPath);
  const datos: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: producto.nombre,
    ...(foto ? { image: foto } : {}),
    ...(producto.descripcion ? { description: producto.descripcion } : {}),
    sku: variante.codigo,
    category: producto.linea.nombre,
  };
  if (conPrecio.length > 0) {
    const precios = conPrecio.map((v) => v.precioCop);
    datos.offers = {
      "@type": "AggregateOffer",
      priceCurrency: "COP",
      lowPrice: Math.min(...precios),
      highPrice: Math.max(...precios),
      offerCount: conPrecio.length,
      availability: conPrecio.some((v) => v.disponible)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    };
  }
  return datos;
}
