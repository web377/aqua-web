// Direcciones absolutas y metadatos a partir de SITE_URL. Sin SITE_URL no se
// publica ninguna dirección: es mejor omitirla que anunciar una equivocada.
// Imports relativos porque vitest no resuelve los alias.

import type { Metadata } from "next";
import { business } from "../../../content/business";
import { enlacePanel } from "../correo/plantillas";

/** null si falta SITE_URL. */
export function urlDelSitio(ruta: string): string | null {
  return enlacePanel(process.env.SITE_URL, ruta);
}

/** Para `alternates` de los metadatos de una página pública. */
export function canonica(ruta: string): Metadata["alternates"] {
  const url = urlDelSitio(ruta);
  return url ? { canonical: url } : undefined;
}

/** Título, descripción, canónica y Open Graph propios de una página. */
export function metadatosDePagina({
  titulo,
  descripcion,
  ruta,
  imagen,
}: {
  titulo: string;
  descripcion: string;
  ruta: string;
  imagen?: string | null;
}): Metadata {
  const url = urlDelSitio(ruta);
  // Next reemplaza el openGraph completo del padre cuando una página define el
  // suyo, y con él se perdería src/app/opengraph-image.tsx. Sin imagen propia
  // se declara la del sitio.
  const delSitio = urlDelSitio("/opengraph-image");
  const imagenes = imagen
    ? [{ url: imagen, alt: titulo }]
    : delSitio
      ? [{ url: delSitio, width: 1200, height: 630, alt: business.tradeName }]
      : null;
  return {
    title: titulo,
    description: descripcion,
    alternates: canonica(ruta),
    openGraph: {
      type: "website",
      locale: "es_CO",
      siteName: business.tradeName,
      title: `${titulo} | ${business.tradeName}`,
      description: descripcion,
      ...(url ? { url } : {}),
      ...(imagenes ? { images: imagenes } : {}),
    },
  };
}
