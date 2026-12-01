import { formatCOP } from "../src/lib/format";
import { business } from "./business";

// Banner de imagen: diseño final (1920×640 en escritorio, 1080×1350 en celular).
export type BannerImagen = {
  tipo: "imagen";
  id: string;
  desktop: { src: string; width: 1920; height: 640 };
  mobile: { src: string; width: 1080; height: 1350 };
  alt: string;
  title: string;
  cta?: { label: string; href: string };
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

// Si está vacío, el inicio no muestra el carrusel. Cuando lleguen los diseños
// de la clienta se agregan banners de tipo "imagen".
export const banners: Banner[] = [
  {
    tipo: "diseno",
    id: "envio-gratis",
    titulo: `Envío gratis desde ${formatCOP(business.domicilioGratisDesde)}`,
    texto: "En tus pedidos dentro de Villavicencio.",
    nota: "Aplican términos y condiciones.",
    cta: { label: "Ver productos", href: "/catalogo" },
    tono: "primario",
  },
  {
    tipo: "diseno",
    id: "piscinas",
    titulo: "Todo para el cuidado de tu piscina",
    texto: "Químicos y accesorios en un solo lugar.",
    lineaSlug: "piscinas-y-accesorios",
    cta: { label: "Ver piscinas", href: "/catalogo?linea=piscinas-y-accesorios" },
    tono: "secundario",
  },
  {
    tipo: "diseno",
    id: "aseo",
    titulo: "Aseo para tu hogar y tu negocio",
    texto: "Productos de aseo en varias presentaciones.",
    lineaSlug: "aseo-hogar-e-institucional",
    cta: { label: "Ver aseo", href: "/catalogo?linea=aseo-hogar-e-institucional" },
    tono: "primario",
  },
];
