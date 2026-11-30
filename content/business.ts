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

export type OpeningHours = {
  label: string;
  /** null significa que el negocio no abre ese día. */
  hours: string | null;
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
};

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
    { label: "Lunes a viernes", hours: "8:00 a. m. – 5:00 p. m." },
    { label: "Sábados", hours: "8:00 a. m. – 12:30 p. m." },
    { label: "Domingos y festivos", hours: null },
  ],
};

// Se calcula en vez de escribir "26 años" a mano, para que no quede desactualizado.
export function yearsInBusiness(): number {
  return new Date().getFullYear() - business.foundedYear;
}

// wa.me exige el número sin "+"; el texto va codificado para no romper la URL.
export function whatsappUrl(text?: string): string {
  const base = `https://wa.me/${business.salesWhatsapp.e164.replace("+", "")}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
