// Enlaces de navegación compartidos por el encabezado (escritorio y celular).

import { mensajeServicioPiscinas, whatsappUrl } from "../../../content/business";

export type InfoLink = {
  label: string;
  href: string;
  /** true = sale de la tienda (se abre en otra pestaña). No se adivina por el href. */
  externo?: true;
};

export const infoLinks: InfoLink[] = [
  // No hay página de piscinas: el servicio se consulta por WhatsApp.
  {
    label: "Servicios de piscinas",
    href: whatsappUrl(mensajeServicioPiscinas),
    externo: true,
  },
  { label: "Nosotros", href: "/nosotros" },
  { label: "Contacto", href: "/contacto" },
];
