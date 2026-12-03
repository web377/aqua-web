import { describe, expect, it } from "vitest";
import {
  contarPorLinea,
  nombresDeLinea,
  productosDestacados,
  productosRecienLlegados,
} from "./inicio";
import type { Producto } from "./tipos";

function p(
  nombre: string,
  linea: string,
  extra: Partial<Producto> = {},
): Producto {
  return {
    slug: nombre.toLowerCase(),
    nombre,
    descripcion: null,
    imagenPath: null,
    destacado: false,
    nuevo: false,
    ordenDestacado: 0,
    ordenNuevo: 0,
    linea: { slug: linea, nombre: linea },
    variantes: [],
    ...extra,
  };
}

const catalogo = [
  p("Zeta", "a", { destacado: true, ordenDestacado: 2 }),
  p("Beta", "a", { destacado: true, ordenDestacado: 1 }),
  p("Alfa", "a"),
  p("Gama", "b", { nuevo: true, ordenNuevo: 2 }),
  p("Delta", "b", { nuevo: true, ordenNuevo: 1 }),
  p("Epsilon", "b", { destacado: true, ordenDestacado: 3 }),
];

describe("productosDestacados", () => {
  it("solo los destacados, por ordenDestacado", () => {
    expect(productosDestacados(catalogo).map((x) => x.nombre)).toEqual([
      "Beta",
      "Zeta",
      "Epsilon",
    ]);
  });

  it("respeta el máximo", () => {
    expect(productosDestacados(catalogo, 2)).toHaveLength(2);
  });

  it("devuelve vacío si no hay ninguno", () => {
    expect(productosDestacados([p("X", "a")])).toEqual([]);
  });

  it("no modifica el arreglo original", () => {
    const copia = [...catalogo];
    productosDestacados(catalogo);
    expect(catalogo).toEqual(copia);
  });
});

describe("productosRecienLlegados", () => {
  it("solo los marcados como nuevos, por ordenNuevo", () => {
    expect(productosRecienLlegados(catalogo).map((x) => x.nombre)).toEqual([
      "Delta",
      "Gama",
    ]);
  });

  it("devuelve vacío si no hay ninguno", () => {
    expect(productosRecienLlegados([p("X", "a")])).toEqual([]);
  });
});

describe("contarPorLinea", () => {
  it("cuenta los productos de la línea", () => {
    expect(contarPorLinea(catalogo, "a")).toBe(3);
    expect(contarPorLinea(catalogo, "b")).toBe(3);
    expect(contarPorLinea(catalogo, "c")).toBe(0);
  });
});

describe("nombresDeLinea", () => {
  it("los primeros por nombre", () => {
    expect(nombresDeLinea(catalogo, "a", 2)).toEqual(["Alfa", "Beta"]);
  });

  it("con destacadosPrimero, los destacados de la línea van antes", () => {
    expect(nombresDeLinea(catalogo, "a", 3, true)).toEqual([
      "Beta",
      "Zeta",
      "Alfa",
    ]);
  });

  it("devuelve menos si la línea tiene pocos", () => {
    expect(nombresDeLinea(catalogo, "c", 3)).toEqual([]);
  });
});
