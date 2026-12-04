import { afterEach, describe, expect, it, vi } from "vitest";
import { datosEstructurados } from "./datos-estructurados";
import type { Producto, Variante } from "./tipos";

const variante: Variante = {
  codigo: "AC003",
  presentacion: "Galón",
  aroma: null,
  precioCop: 1000,
  disponible: true,
  orden: 0,
};

function producto(imagenPath: string | null): Producto {
  return {
    slug: "acido",
    nombre: "Ácido",
    descripcion: null,
    imagenPath,
    destacado: false,
    nuevo: false,
    ordenDestacado: 0,
    ordenNuevo: 0,
    linea: { slug: "quimicos", nombre: "Químicos" },
    variantes: [variante],
  };
}

describe("datosEstructurados: offers", () => {
  it("con una presentación es una Offer con precio y disponibilidad", () => {
    expect(datosEstructurados(producto(null), variante).offers).toMatchObject({
      "@type": "Offer",
      price: 1000,
      priceCurrency: "COP",
      availability: "https://schema.org/InStock",
    });
  });

  it("con varias las agrupa y cada una lleva su precio", () => {
    const dos = producto(null);
    dos.variantes = [variante, { ...variante, codigo: "AC004", precioCop: 3000, disponible: false }];
    expect(datosEstructurados(dos, variante).offers).toMatchObject({
      "@type": "AggregateOffer",
      lowPrice: 1000,
      highPrice: 3000,
      offerCount: 2,
      offers: [{ price: 1000 }, { price: 3000, availability: "https://schema.org/OutOfStock" }],
    });
  });

  it("sin precio no hay offers", () => {
    const sin = producto(null);
    sin.variantes = [{ ...variante, precioCop: null }];
    expect(datosEstructurados(sin, variante)).not.toHaveProperty("offers");
  });
});

describe("datosEstructurados: image", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("incluye la URL pública cuando hay foto", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ejemplo.supabase.co");
    expect(datosEstructurados(producto("id/foto.webp"), variante).image).toBe(
      "https://ejemplo.supabase.co/storage/v1/object/public/productos/id/foto.webp",
    );
  });

  it("sin foto no incluye image", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ejemplo.supabase.co");
    expect(datosEstructurados(producto(null), variante)).not.toHaveProperty("image");
  });
});
