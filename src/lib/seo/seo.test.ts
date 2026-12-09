import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { business } from "../../../content/business";
import { productLines } from "../../../content/lines";
import { textoAvisoCookies } from "../analitica/consentimiento";
import { migasDePan } from "../catalogo/datos-estructurados";
import type { Producto } from "../catalogo/tipos";
import { textoLlms } from "./llms";
import { mapaDelSitio, reglasRobots, RUTAS_PRIVADAS } from "./rastreo";
import { canonica, metadatosDePagina } from "./sitio";

const SITIO = "https://tienda.example";
beforeEach(() => vi.stubEnv("SITE_URL", `${SITIO}/`));
afterEach(() => vi.unstubAllEnvs());

const lineas = [
  { slug: "con-productos", nombre: "Con productos", orden: 0 },
  { slug: "vacia", nombre: "Vacía", orden: 1 },
];
const producto: Producto = {
  slug: "cloro",
  nombre: "Cloro",
  descripcion: null,
  imagenPath: null,
  destacado: false,
  nuevo: false,
  ordenDestacado: 0,
  ordenNuevo: 0,
  linea: { slug: "con-productos", nombre: "Con productos" },
  variantes: [
    { codigo: "C1", presentacion: "Galón", aroma: null, precioCop: 1000, disponible: true, orden: 0 },
  ],
  actualizadoEn: "2026-11-30T10:00:00Z",
};

describe("sitemap", () => {
  const mapa = () =>
    mapaDelSitio(lineas, [producto, { ...producto, slug: "sin", variantes: [] }]);
  const urls = () => mapa().map((e) => e.url);

  it("incluye fichas y líneas con su fecha", () => {
    expect(urls()).toContain(`${SITIO}/producto/cloro`);
    expect(urls()).toContain(`${SITIO}/catalogo?linea=con-productos`);
    expect(mapa().find((e) => e.url.endsWith("/producto/cloro"))?.lastModified).toEqual(
      new Date("2026-11-30T10:00:00Z"),
    );
  });

  it("omite lo privado, las fichas sin variantes y las líneas vacías", () => {
    for (const ruta of RUTAS_PRIVADAS) {
      expect(urls().some((u) => u.startsWith(SITIO + ruta))).toBe(false);
    }
    expect(urls()).not.toContain(`${SITIO}/producto/sin`);
    expect(urls()).not.toContain(`${SITIO}/catalogo?linea=vacia`);
  });

  it("sin SITE_URL sale vacío", () => {
    vi.stubEnv("SITE_URL", "");
    expect(mapaDelSitio(lineas, [producto])).toEqual([]);
    expect(canonica("/pqr")).toBeUndefined();
  });
});

describe("robots", () => {
  it("bloquea lo privado y /api, y declara el sitemap", () => {
    expect(reglasRobots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: [...RUTAS_PRIVADAS, "/api"] },
      sitemap: `${SITIO}/sitemap.xml`,
    });
  });
});

describe("metadatos y migas", () => {
  it("arma canónica y Open Graph con SITE_URL", () => {
    const m = metadatosDePagina({ titulo: "Cloro", descripcion: "d", ruta: "/producto/cloro" });
    expect(m.alternates).toEqual({ canonical: `${SITIO}/producto/cloro` });
    expect(m.openGraph).toMatchObject({ url: `${SITIO}/producto/cloro`, description: "d" });
    // Sin imagen propia va la del sitio (src/app/opengraph-image.tsx).
    expect(m.openGraph).toMatchObject({
      images: [{ url: `${SITIO}/opengraph-image`, width: 1200, height: 630 }],
    });
  });

  it("numera las migas desde el inicio", () => {
    expect(migasDePan([{ nombre: "Cloro", ruta: "/producto/cloro" }]).itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Inicio", item: `${SITIO}/` },
      { "@type": "ListItem", position: 2, name: "Cloro", item: `${SITIO}/producto/cloro` },
    ]);
  });
});

describe("llms.txt", () => {
  it("enlaza cada línea y trae los datos del negocio", () => {
    const texto = textoLlms();
    for (const linea of productLines) {
      expect(texto).toContain(`[${linea.name}](${SITIO}/catalogo?linea=${linea.slug})`);
    }
    for (const dato of [business.address.street, business.email, business.phone.display]) {
      expect(texto).toContain(dato);
    }
  });

  it("toma el horario solo de business", () => {
    const texto = textoLlms();
    expect(texto).not.toContain("Horario de atención");
    expect(texto).toContain("Sábados: 8:00 a. m. – 12:00 p. m.");
  });
});

describe("aviso de cookies", () => {
  it("nombra solo los servicios activos", () => {
    expect(textoAvisoCookies(true, true)).toBe(
      "Usamos cookies de Google Analytics para medir las visitas y de Instagram para mostrar nuestras publicaciones.",
    );
    expect(textoAvisoCookies(false, true)).toBe(
      "Usamos cookies de Instagram para mostrar nuestras publicaciones.",
    );
    expect(textoAvisoCookies(true, false)).toBe(
      "Usamos cookies de Google Analytics para medir las visitas.",
    );
  });
});
