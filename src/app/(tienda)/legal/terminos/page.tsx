// Políticas de venta.
import type { Metadata } from "next";
import { terminos } from "@content/legal/terminos";
import { DocumentoLegal } from "@/components/legal/DocumentoLegal";
import { canonica } from "@/lib/seo/sitio";

export const metadata: Metadata = {
  alternates: canonica("/legal/terminos"),
  title: terminos.title,
};

// El banner repite lo que dice la sección de domicilios; el texto legal manda.
const imagenes = {
  "domicilios-en-villavicencio": {
    src: "/banners/banner-domicilio.jpg",
    alt: "Domicilio gratis por compras superiores a $150.000 en los días de rutas asignadas, no aplica para mayoristas. Pedidos extraruta confirmados antes de las 2:00 p. m. se entregan al día siguiente. Horario: lunes a viernes de 8:00 a. m. a 5:00 p. m. y sábados de 8:00 a. m. a 12:00 m.",
    width: 900,
    height: 1600,
  },
};

export default function PaginaTerminos() {
  return <DocumentoLegal documento={terminos} imagenes={imagenes} />;
}
