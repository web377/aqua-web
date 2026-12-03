import { describe, expect, it } from "vitest";
import { construirIndice } from "./indice";
import type { Producto } from "./tipos";

const producto = (slug: string, destacado: boolean): Producto => ({
  slug,
  nombre: slug,
  descripcion: "no viaja al navegador",
  imagenPath: null,
  destacado,
  nuevo: false,
  ordenDestacado: 0,
  ordenNuevo: 0,
  linea: { slug: "linea", nombre: "Línea" },
  variantes: [],
});

describe("construirIndice", () => {
  it("incluye destacado y no lleva datos de más", () => {
    const indice = construirIndice([producto("a", true), producto("b", false)]);
    expect(indice.map((p) => p.destacado)).toEqual([true, false]);
    expect(Object.keys(indice[0]).sort()).toEqual([
      "codigos",
      "destacado",
      "foto",
      "linea",
      "nombre",
      "precioDesde",
      "slug",
    ]);
  });
});
