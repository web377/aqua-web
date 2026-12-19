// Mapa del sitio y reglas para los buscadores.

import type { MetadataRoute } from "next";
import { cookies } from "../../../content/legal/cookies";
import { datos } from "../../../content/legal/datos";
import { terminos } from "../../../content/legal/terminos";
import type { Linea, Producto } from "../catalogo/tipos";
import { urlDelSitio } from "./sitio";

/**
 * Zonas privadas o sin contenido para un buscador. /admin no va aquí a
 * propósito: robots.txt es público y anunciaría dónde está el panel. El panel
 * ya se protege con robots noindex en src/app/admin/layout.tsx.
 */
export const RUTAS_PRIVADAS = [
  "/cuenta",
  "/ingresar",
  "/checkout",
  "/carrito",
  "/consultar-pedido",
];

const PAGINAS_FIJAS = ["/", "/catalogo", "/nosotros", "/contacto", "/pqr"];

/** La fecha más reciente de las que existan. */
function ultima(fechas: (string | undefined)[]): Date | undefined {
  const validas = fechas.flatMap((f) => (f ? [new Date(f).getTime()] : []));
  return validas.length ? new Date(Math.max(...validas)) : undefined;
}

export function mapaDelSitio(lineas: Linea[], productos: Producto[]): MetadataRoute.Sitemap {
  // Sin variantes la ficha responde 404.
  const publicados = productos.filter((p) => p.variantes.length > 0);
  const entradas: { ruta: string; fecha?: Date }[] = [
    ...PAGINAS_FIJAS.map((ruta) => ({ ruta })),
    ...[terminos, datos, cookies].map((doc) => ({
      ruta: `/legal/${doc.slug}`,
      fecha: ultima([doc.effectiveDate]),
    })),
    ...lineas.flatMap((linea) => {
      const suyos = publicados.filter((p) => p.linea.slug === linea.slug);
      if (suyos.length === 0) return [];
      return [
        {
          ruta: `/catalogo?linea=${linea.slug}`,
          fecha: ultima([linea.actualizadoEn, ...suyos.map((p) => p.actualizadoEn)]),
        },
      ];
    }),
    ...publicados.map((p) => ({
      ruta: `/producto/${p.slug}`,
      fecha: ultima([p.actualizadoEn]),
    })),
  ];
  return entradas.flatMap(({ ruta, fecha }) => {
    const url = urlDelSitio(ruta);
    return url ? [{ url, ...(fecha ? { lastModified: fecha } : {}) }] : [];
  });
}

export function reglasRobots(): MetadataRoute.Robots {
  const sitemap = urlDelSitio("/sitemap.xml");
  return {
    rules: { userAgent: "*", allow: "/", disallow: [...RUTAS_PRIVADAS, "/api"] },
    ...(sitemap ? { sitemap } : {}),
  };
}
