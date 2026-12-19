import { describe, expect, it } from "vitest";
import type { ProductoIndice } from "@/lib/catalogo/indice";
import { elegirSugerencias, metaDelCarrito } from "./sugerencias";

const p = (slug: string, linea: string, precioDesde: number | null, destacado = false): ProductoIndice => ({
  slug,
  nombre: slug,
  codigos: [],
  linea,
  foto: null,
  precioDesde,
  destacado,
});

describe("elegirSugerencias", () => {
  const indice = [
    p("cloro", "piscinas", 20000),
    p("jabon", "aseo", 3700, true),
    p("sin-precio", "aseo", null, true),
    p("trapero", "aseo", 9000),
    p("alguicida", "piscinas", 30000, true),
  ];

  it("excluye lo que ya está en el carrito y lo que no tiene precio", () => {
    const r = elegirSugerencias(indice, new Set(["jabon"]), 0).map((x) => x.slug);
    expect(r).not.toContain("jabon");
    expect(r).not.toContain("sin-precio");
  });

  it("prioriza la misma línea del carrito y luego los destacados", () => {
    const r = elegirSugerencias(indice, new Set(["jabon"]), 0).map((x) => x.slug);
    expect(r).toEqual(["trapero", "alguicida", "cloro"]);
  });

  it("bajo el mínimo suma puntos al producto que lo completa solo", () => {
    const r = elegirSugerencias(indice, new Set(["jabon"]), 11300).map((x) => x.slug);
    // trapero (misma línea, 2) empata con alguicida (destacado + completa, 2): gana el orden.
    expect(r.slice(0, 2)).toEqual(["trapero", "alguicida"]);
  });

  it("respeta el máximo", () => {
    expect(elegirSugerencias(indice, new Set(), 0, 2)).toHaveLength(2);
  });
});

describe("metaDelCarrito", () => {
  it("bajo el mínimo muestra lo que falta para pagar en línea", () => {
    expect(metaDelCarrito(10000, 15000, 150000)).toEqual({ tipo: "minimo", falta: 5000, meta: 15000 });
  });
  it("con el mínimo cumplido pasa al domicilio gratis", () => {
    expect(metaDelCarrito(15000, 15000, 150000)).toEqual({ tipo: "domicilio", falta: 135000, meta: 150000 });
  });
  it("sin pago en línea va directo al domicilio gratis", () => {
    expect(metaDelCarrito(5000, null, 150000).tipo).toBe("domicilio");
  });
  it("desde el umbral, completo", () => {
    expect(metaDelCarrito(150000, 15000, 150000)).toEqual({ tipo: "completo" });
  });
});
