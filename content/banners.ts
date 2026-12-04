import type { StaticImageData } from "next/image";
import escritorio1 from "../public/banners/banner-1-escritorio.webp";
import movil1 from "../public/banners/banner-1-movil.webp";
import escritorio2 from "../public/banners/banner-2-escritorio.webp";
import movil2 from "../public/banners/banner-2-movil.webp";
import escritorio3 from "../public/banners/banner-3-escritorio.webp";
import movil3 from "../public/banners/banner-3-movil.webp";
import escritorio4 from "../public/banners/banner-4-escritorio.webp";
import movil4 from "../public/banners/banner-4-movil.webp";

// Banner de imagen: diseño final (1920×640 en escritorio, 1080×1080 en celular).
// El botón viene dibujado en la imagen: todo el banner es el enlace.
export type BannerImagen = {
  tipo: "imagen";
  id: string;
  // Importadas de forma estática: traen sus dimensiones y la miniatura para el
  // desenfoque mientras cargan.
  desktop: StaticImageData;
  mobile: StaticImageData;
  /** Describe la imagen, incluido el texto dibujado: es el nombre del enlace. */
  alt: string;
  href: string;
};

// Banner diseñado con código, con información real del negocio. "primario" es
// un fondo azul oscuro con texto blanco; "secundario", un fondo claro con texto
// azul (el azul secundario no da contraste AA con texto blanco).
export type BannerDiseno = {
  tipo: "diseno";
  id: string;
  titulo: string;
  texto: string;
  nota?: string;
  /** Si existe, muestra el ícono de esa línea (decorativo). */
  lineaSlug?: string;
  cta: { label: string; href: string };
  tono: "primario" | "secundario";
};

export type Banner = BannerImagen | BannerDiseno;

// Los archivos viven en public/banners/.
function bannerImagen(
  numero: number,
  desktop: StaticImageData,
  mobile: StaticImageData,
  href: string,
  alt: string,
): BannerImagen {
  return { tipo: "imagen", id: `banner-${numero}`, desktop, mobile, alt, href };
}

// Si está vacío, el inicio no muestra el carrusel.
export const banners: Banner[] = [
  bannerImagen(
    1,
    escritorio1,
    movil1,
    "/catalogo",
    "Aqua Suministros: todo para tu limpieza. Hogar, negocios y empresas. Venta al por mayor y al detal. Explorar productos.",
  ),
  bannerImagen(
    2,
    escritorio2,
    movil2,
    "/catalogo?q=ropa",
    "Línea de lavandería: el cuidado de cada prenda. Detergente líquido y suavizante para ropa. Ver productos.",
  ),
  bannerImagen(
    3,
    escritorio3,
    movil3,
    "/catalogo?linea=aromas-y-esencias",
    "Aromas para tus espacios: dale tu aroma a cada espacio. Descubre nuestros perfumantes para telas. Explorar aromas.",
  ),
  bannerImagen(
    4,
    escritorio4,
    movil4,
    "/catalogo?linea=cuidado-automotriz",
    "Línea automotriz: el cuidado de tu vehículo. Silicona y llantina para tu rutina de cuidado. Ver línea automotriz.",
  ),
];
