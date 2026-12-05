// Texto exacto de content/legal/fuentes/cookies.md convertido a estructura (la
// prueba cookies.test.ts compara ambos). Todo cambio exige una versión nueva.
import type { LegalDoc } from "./types";

export const cookies: LegalDoc = {
  slug: "cookies",
  version: "1.0.0",
  effectiveDate: "2026-12-05",
  title: "Política de cookies",
  intro: [
    {
      tipo: "parrafo",
      destacado: "Industrias Aqua",
      texto: " · Angélica María Gordillo · NIT 40332191\nCalle 37C # 24-12, Villavicencio, Meta · web@aquasuministros.com",
    },
  ],
  sections: [
    {
      id: "que-son-las-cookies",
      nivel: 2,
      titulo: "1. Qué son las cookies",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Las cookies son pequeños archivos que el sitio guarda en tu navegador para recordar información entre visitas. Algunos datos parecidos se guardan en el almacenamiento local del navegador; en esta política los tratamos igual que las cookies.",
        },
      ],
    },
    {
      id: "necesarias",
      nivel: 2,
      titulo: "2. Necesarias",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Hacen funcionar el sitio y no requieren tu aceptación:",
        },
        {
          tipo: "lista",
          elementos: [
            "Sesión: mantiene abierta tu cuenta de cliente cuando inicias sesión. Son cookies seguras que el sitio no deja leer desde el navegador y se borran al cerrar sesión o al vencer.",
            "Carrito: recuerda los productos que agregaste al carrito.",
            "Tu elección sobre cookies: recuerda si aceptaste o rechazaste la analítica, para no preguntarte en cada visita.",
          ],
        },
      ],
    },
    {
      id: "analitica-y-contenido-de-instagram",
      nivel: 2,
      titulo: "3. Analítica y contenido de Instagram",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Solo se activan si las aceptas en el aviso de cookies:",
        },
        {
          tipo: "lista",
          elementos: [
            "Google Analytics: mide de forma agregada cómo se usa el sitio, con las cookies _ga y _ga_*. Google almacena estos datos en servidores fuera de Colombia.",
            "Publicaciones de Instagram: con tu aceptación mostramos las publicaciones de Instagram dentro del sitio, y Meta puede guardar sus propias cookies. Sin aceptación solo ves enlaces a Instagram y no se carga nada de Meta.",
          ],
        },
      ],
    },
    {
      id: "servicios-de-terceros-en-paginas-concretas",
      nivel: 2,
      titulo: "4. Servicios de terceros en páginas concretas",
      bloques: [
        {
          tipo: "lista",
          elementos: [
            "Google Maps: se carga solo cuando eliges domicilio en el checkout, para mostrar el mapa y las sugerencias de dirección. Google trata esos datos según su propia política de privacidad.",
            "Cloudflare Turnstile: se carga en los formularios para comprobar que los envía una persona y no un programa automático.",
          ],
        },
      ],
    },
    {
      id: "como-cambiar-tu-eleccion",
      nivel: 2,
      titulo: "5. Cómo cambiar tu elección",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Puedes cambiar tu elección en cualquier momento desde el enlace \"Configurar cookies\" del pie de página. Si retiras la aceptación, dejamos de cargar la analítica y las publicaciones de Instagram y borramos las cookies de analítica. También puedes borrar las cookies desde la configuración de tu navegador.",
        },
        {
          tipo: "parrafo",
          texto: "Para más información sobre cómo tratamos tus datos, consulta la política de tratamiento de datos personales.",
        },
      ],
    },
  ],
};
