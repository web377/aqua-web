import type { MetadataRoute } from "next";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";
import { mapaDelSitio } from "@/lib/seo/rastreo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { lineas, productos } = await obtenerCatalogo();
  return mapaDelSitio(lineas, productos);
}
