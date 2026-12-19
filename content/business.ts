// Datos reales del negocio. Es la única fuente: ningún componente debe
// escribir estos valores a mano.
// Los campos en null todavía no los ha entregado la clienta. El componente que
// los muestre debe ocultarlos si son null; nunca se rellenan con datos inventados.

export type Contact = {
  /** Texto para mostrar en pantalla. */
  display: string;
  /** Formato internacional, para enlaces tel: y wa.me. */
  e164: string;
};

export type DiaSemana =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export type OpeningHours = {
  /** Texto para mostrar, por ejemplo "Lunes a viernes". */
  label: string;
  /** Nombres en inglés, como los usa schema.org. */
  dias: DiaSemana[];
  /** Formato "HH:MM" de 24 horas. null en abre y cierra = cerrado. */
  abre: string | null;
  cierra: string | null;
};

export type Business = {
  tradeName: string;
  legalName: string;
  /** La titular es persona natural. */
  legalPersonType: "natural";
  nit: string;
  address: {
    street: string;
    city: string;
    region: string;
    country: "CO";
  };
  email: string;
  /** Responsable de pagos y reclamos. */
  claimsOfficer: string;
  /** Teléfono del punto de venta. */
  phone: Contact;
  /** WhatsApp de ventas. */
  salesWhatsapp: Contact;
  instagram: {
    handle: string;
    url: string;
  };
  foundedYear: number;
  openingHours: OpeningHours[];
  geo: { latitude: number; longitude: number };
  googleMapsUrl: string;
  /** Descripción del servicio de piscinas. */
  servicioPiscinas: string;
  /** Frase corta que describe lo que vende el negocio. */
  tagline: string;
  /** Subtotal en COP desde el cual el domicilio es gratis (en zonas con tarifa). */
  domicilioGratisDesde: number;
  /**
   * Subtotal mínimo en COP (solo productos) para pagar en línea con Mercado Pago.
   * Por debajo, la comisión fija se come la venta. No aplica a envío a otra ciudad.
   */
  pagoEnLineaMinimo: number;
};

/** Nombre con el que saluda el panel de administración. */
export const nombreAdministradora = "Angélica";

export const business: Business = {
  tradeName: "Aqua Suministros",
  legalName: "Angélica María Gordillo",
  legalPersonType: "natural",
  nit: "40332191",
  address: {
    street: "Calle 37C # 24-12",
    city: "Villavicencio",
    region: "Meta",
    country: "CO",
  },
  email: "web@aquasuministros.com",
  claimsOfficer: "Jadi Montiel",
  phone: { display: "310 234 1442", e164: "+573102341442" },
  salesWhatsapp: { display: "310 800 1268", e164: "+573108001268" },
  instagram: {
    handle: "aquasuministros",
    url: "https://www.instagram.com/aquasuministros/",
  },
  foundedYear: 2000,
  openingHours: [
    {
      label: "Lunes a viernes",
      dias: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      abre: "08:00",
      cierra: "17:00",
    },
    { label: "Sábados", dias: ["Saturday"], abre: "08:00", cierra: "12:00" },
    {
      label: "Domingos y festivos",
      dias: ["Sunday"],
      abre: null,
      cierra: null,
    },
  ],
  geo: { latitude: 4.15284, longitude: -73.629379 },
  googleMapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Aqua%20Suministros%20Villavicencio&query_place_id=ChIJ7wyKwMItPo4R2YUrmdlFdJw",
  servicioPiscinas: "Diseño, construcción y mantenimiento de piscinas",
  tagline:
    "Químicos, productos de aseo y artículos para piscinas en Villavicencio",
  domicilioGratisDesde: 150000,
  pagoEnLineaMinimo: 15000,
};

// Se calcula en vez de escribir "26 años" a mano, para que no quede desactualizado.
export function yearsInBusiness(): number {
  return new Date().getFullYear() - business.foundedYear;
}

// Mensaje con el que se pregunta por el servicio de piscinas; lo usan el menú
// de información y la sección del inicio.
export const mensajeServicioPiscinas =
  "Hola, quiero información sobre el servicio de piscinas.";

// wa.me exige el número sin "+"; el texto va codificado para no romper la URL.
export function whatsappUrl(text?: string): string {
  const base = `https://wa.me/${business.salesWhatsapp.e164.replace("+", "")}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
