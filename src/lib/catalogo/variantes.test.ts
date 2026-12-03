import { describe, expect, it } from "vitest";
import type { Producto, Variante } from "./tipos";
import {
  aromasDe,
  elegirVariante,
  presentacionesPara,
  varianteAlCambiarAroma,
} from "./variantes";

function v(
  codigo: string,
  presentacion: string,
  opciones: Partial<Variante> = {},
): Variante {
  return {
    codigo,
    presentacion,
    aroma: null,
    precioCop: 1000,
    disponible: true,
    orden: 0,
    ...opciones,
  };
}

function producto(variantes: Variante[]): Producto {
  return {
    slug: "p",
    nombre: "P",
    descripcion: null,
    imagenPath: null,
    destacado: false,
    nuevo: false,
    ordenDestacado: 0,
    ordenNuevo: 0,
    linea: { slug: "l", nombre: "L" },
    variantes,
  };
}

// Sin aromas: cuatro presentaciones.
const sinAromas = producto([
  v("AC001", "Litro"),
  v("AC002", "Medio galón"),
  v("AC003", "Galón"),
  v("AC004", "Garrafa"),
]);

// Con aromas: Lavanda y Cítrico, y la presentación 5 L solo existe en Lavanda.
const conAromas = producto([
  v("AM001", "1 L", { aroma: "Lavanda" }),
  v("AM002", "5 L", { aroma: "Lavanda" }),
  v("AM003", "1 L", { aroma: "Cítrico" }),
  v("AM004", "500 ml", { aroma: "Manzana" }),
]);

describe("elegirVariante", () => {
  it("devuelve la variante con ese código", () => {
    expect(elegirVariante(sinAromas, "AC003")?.presentacion).toBe("Galón");
  });

  it("no distingue mayúsculas ni espacios alrededor", () => {
    expect(elegirVariante(sinAromas, "ac003")?.codigo).toBe("AC003");
    expect(elegirVariante(sinAromas, " Ac003 ")?.codigo).toBe("AC003");
  });

  it("con un código inválido devuelve la primera disponible con precio", () => {
    expect(elegirVariante(sinAromas, "NOEXISTE")?.codigo).toBe("AC001");
  });

  it("sin código devuelve la primera disponible con precio", () => {
    const p = producto([
      v("A", "x", { precioCop: null }),
      v("B", "y", { disponible: false }),
      v("C", "z"),
    ]);
    expect(elegirVariante(p)?.codigo).toBe("C");
  });

  it("si ninguna tiene precio, la primera disponible", () => {
    const p = producto([
      v("A", "x", { disponible: false, precioCop: null }),
      v("B", "y", { precioCop: null }),
    ]);
    expect(elegirVariante(p)?.codigo).toBe("B");
  });

  it("si ninguna está disponible, la primera", () => {
    const p = producto([
      v("A", "x", { disponible: false }),
      v("B", "y", { disponible: false }),
    ]);
    expect(elegirVariante(p)?.codigo).toBe("A");
  });

  it("devuelve undefined si el producto no tiene variantes", () => {
    expect(elegirVariante(producto([]))).toBeUndefined();
  });

  it("respeta un código válido aunque esté agotada o sin precio", () => {
    const p = producto([
      v("A", "x"),
      v("B", "y", { disponible: false, precioCop: null }),
    ]);
    expect(elegirVariante(p, "B")?.codigo).toBe("B");
  });
});

describe("aromasDe", () => {
  it("devuelve lista vacía si el producto no tiene aromas", () => {
    expect(aromasDe(sinAromas)).toEqual([]);
  });

  it("devuelve los aromas distintos en el orden de las variantes", () => {
    expect(aromasDe(conAromas)).toEqual(["Lavanda", "Cítrico", "Manzana"]);
  });
});

describe("presentacionesPara", () => {
  it("sin aromas devuelve todas las variantes", () => {
    expect(presentacionesPara(sinAromas, null).map((x) => x.codigo)).toEqual([
      "AC001",
      "AC002",
      "AC003",
      "AC004",
    ]);
  });

  it("con aromas devuelve solo las de ese aroma, en orden", () => {
    expect(presentacionesPara(conAromas, "Lavanda").map((x) => x.codigo)).toEqual(
      ["AM001", "AM002"],
    );
    expect(presentacionesPara(conAromas, "Manzana").map((x) => x.codigo)).toEqual(
      ["AM004"],
    );
  });
});

describe("varianteAlCambiarAroma", () => {
  it("conserva la presentación cuando el aroma nuevo la tiene", () => {
    const actual = conAromas.variantes[0]; // Lavanda 1 L
    expect(varianteAlCambiarAroma(conAromas, actual, "Cítrico").codigo).toBe(
      "AM003",
    );
  });

  it("si el aroma nuevo no tiene esa presentación, toma la primera de ese aroma", () => {
    const actual = conAromas.variantes[1]; // Lavanda 5 L
    expect(varianteAlCambiarAroma(conAromas, actual, "Cítrico").codigo).toBe(
      "AM003",
    );
    expect(varianteAlCambiarAroma(conAromas, actual, "Manzana").codigo).toBe(
      "AM004",
    );
  });

  it("si el aroma no existe, deja la variante actual", () => {
    const actual = conAromas.variantes[0];
    expect(varianteAlCambiarAroma(conAromas, actual, "Fresa")).toBe(actual);
  });
});
