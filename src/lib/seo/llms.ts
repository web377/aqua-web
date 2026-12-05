// Contenido de /llms.txt. Todo sale de business.ts, lines.ts y la página de
// términos; aquí no se escriben datos del negocio.

import { business, whatsappUrl } from "../../../content/business";
import { cookies } from "../../../content/legal/cookies";
import { datos } from "../../../content/legal/datos";
import { terminos } from "../../../content/legal/terminos";
import type { BloqueLegal } from "../../../content/legal/types";
import { productLines } from "../../../content/lines";
import { formatHorario } from "../format";
import { urlDelSitio } from "./sitio";

const enlace = (texto: string, ruta: string) => `[${texto}](${urlDelSitio(ruta) ?? ruta})`;

function bloquesDe(id: string): BloqueLegal[] {
  const seccion = terminos.sections.find((s) => s.id === id);
  if (!seccion) throw new Error(`llms: no existe la sección ${id}`);
  return seccion.bloques;
}

const lineasDe = (bloque: BloqueLegal) =>
  bloque.tipo === "lista"
    ? bloque.elementos
    : [`${bloque.destacado ?? ""}${bloque.texto}`];

export function textoLlms(): string {
  const { address } = business;
  const direccion = `${address.street}, ${address.city}, ${address.region}, Colombia`;
  // El horario de la lista de domicilios se omite: el horario sale de business.
  const domicilios = bloquesDe("domicilios-en-villavicencio")
    .flatMap(lineasDe)
    .filter((linea) => !linea.startsWith("Horario de atención"));
  const porMayor = bloquesDe("modalidades-de-compra").find(
    (b) => b.tipo === "parrafo" && b.destacado === "Compras al por mayor:",
  );
  const nombreLegal = terminos.intro[0];
  const marca = nombreLegal.tipo === "parrafo" ? nombreLegal.destacado : undefined;

  return `# ${business.tradeName}

> ${business.tagline}.

## Qué es ${marca}

${terminos.intro.slice(1, 2).flatMap(lineasDe).join("\n")}

- Nombre comercial: ${business.tradeName}
- Responsable: ${business.legalName}, NIT ${business.nit}
- Desde el año ${business.foundedYear}

## Qué vende

${productLines.map((l) => `- ${enlace(l.name, `/catalogo?linea=${l.slug}`)}`).join("\n")}
- Servicio de piscinas: ${business.servicioPiscinas}

## Dónde está

${direccion}
[Ver en el mapa](${business.googleMapsUrl})

## Cómo se compra

- En línea: el pedido se hace en ${enlace("la tienda", "/catalogo")} y el pago se confirma por WhatsApp.
- Recoger en tienda: ${address.street}, ${address.city}.
- Domicilio en ${address.city}: según las condiciones siguientes.
${porMayor ? `- ${lineasDe(porMayor).join(" ")}\n` : ""}
### Domicilios en ${address.city}

${domicilios.map((d) => `- ${d}`).join("\n")}

### Envíos a otras ciudades

${bloquesDe("envios-a-otras-ciudades").flatMap(lineasDe).join("\n")}

Condiciones completas: ${enlace(terminos.title, "/legal/terminos")}

## Políticas

${[terminos, datos, cookies].map((d) => `- ${enlace(d.title, `/legal/${d.slug}`)}`).join("\n")}

## Horario

${business.openingHours.map((d) => `- ${d.label}: ${formatHorario(d)}`).join("\n")}

## Contacto

- Teléfono: ${business.phone.display}
- [WhatsApp de ventas: ${business.salesWhatsapp.display}](${whatsappUrl()})
- Correo: ${business.email}
- [Instagram: @${business.instagram.handle}](${business.instagram.url})
- ${enlace("Página de contacto", "/contacto")}
`;
}
