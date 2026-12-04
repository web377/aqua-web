import { describe, expect, it, vi } from "vitest";
import { business } from "../../content/business";
import { datosDelNegocio, jsonLd } from "./datos-negocio";

describe("datosDelNegocio", () => {
  const datos = datosDelNegocio();

  it("describe al negocio con los datos de business", () => {
    expect(datos["@context"]).toBe("https://schema.org");
    expect(datos["@type"]).toEqual(["Store", "LocalBusiness"]);
    expect(datos.name).toBe(business.tradeName);
    expect(datos.address.streetAddress).toBe(business.address.street);
    expect(datos.address.addressLocality).toBe(business.address.city);
    expect(datos.telephone).toBe(business.phone.e164);
    expect(datos.email).toBe(business.email);
    expect(datos.sameAs).toEqual([business.instagram.url]);
    expect(datos.hasMap).toBe(business.googleMapsUrl);
  });

  it("incluye solo los días con horario", () => {
    const abiertos = business.openingHours.filter((h) => h.abre && h.cierra);
    expect(datos.openingHoursSpecification).toHaveLength(abiertos.length);
    for (const e of datos.openingHoursSpecification) {
      expect(e.opens).toMatch(/^\d{2}:\d{2}$/);
      expect(e.closes).toMatch(/^\d{2}:\d{2}$/);
    }
  });

  it("no inventa priceRange ni aggregateRating", () => {
    for (const clave of ["priceRange", "aggregateRating"]) {
      expect(datos).not.toHaveProperty(clave);
    }
  });

  it("publica url y logo solo con SITE_URL", () => {
    vi.stubEnv("SITE_URL", "");
    expect(datosDelNegocio()).not.toHaveProperty("url");
    vi.stubEnv("SITE_URL", "https://tienda.example");
    expect(datosDelNegocio()).toMatchObject({
      url: "https://tienda.example/",
      logo: "https://tienda.example/brand/logo-aqua-header.png",
    });
    vi.unstubAllEnvs();
  });
});

describe("jsonLd", () => {
  it("escapa < para que no pueda cerrar la etiqueta script", () => {
    const texto = jsonLd({ nombre: "</script><b>" });
    expect(texto).not.toContain("<");
    expect(JSON.parse(texto)).toEqual({ nombre: "</script><b>" });
  });
});
