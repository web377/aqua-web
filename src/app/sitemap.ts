import type { MetadataRoute } from "next";
import { enlacePanel } from "@/lib/correo/plantillas";

// Páginas públicas fijas que se pueden indexar. Sin SITE_URL no hay direcciones
// absolutas que publicar y el mapa sale vacío.
const RUTAS = ["/", "/catalogo", "/nosotros", "/contacto", "/pqr", "/legal/terminos"];

export default function sitemap(): MetadataRoute.Sitemap {
  return RUTAS.flatMap((ruta) => {
    const url = enlacePanel(process.env.SITE_URL, ruta);
    return url ? [{ url }] : [];
  });
}
