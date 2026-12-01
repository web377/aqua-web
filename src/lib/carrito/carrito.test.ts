import { describe, expect, it } from "vitest";
import {
  MAX_CANTIDAD,
  MAX_LINEAS,
  agregar,
  cambiarCantidad,
  quitar,
  sanear,
  totalUnidades,
} from "./carrito";

describe("agregar", () => {
  it("agrega una línea nueva", () => {
    expect(agregar([], "AC003", 2)).toEqual([{ codigo: "AC003", cantidad: 2 }]);
  });

  it("suma si el código ya existe", () => {
    const lineas = [{ codigo: "AC003", cantidad: 2 }];
    expect(agregar(lineas, "ac003", 3)).toEqual([{ codigo: "AC003", cantidad: 5 }]);
  });

  it("no pasa del tope de cantidad", () => {
    const lineas = [{ codigo: "AC003", cantidad: 98 }];
    expect(agregar(lineas, "AC003", 5)[0].cantidad).toBe(MAX_CANTIDAD);
    expect(agregar([], "AC003", 500)[0].cantidad).toBe(MAX_CANTIDAD);
  });

  it("no agrega más líneas del tope", () => {
    const llenas = Array.from({ length: MAX_LINEAS }, (_, i) => ({
      codigo: `C${i}`,
      cantidad: 1,
    }));
    expect(agregar(llenas, "NUEVO", 1)).toBe(llenas);
    // Pero sí suma a una línea existente aunque esté llena.
    expect(agregar(llenas, "C0", 1)[0].cantidad).toBe(2);
  });

  it("ignora cantidades inválidas y códigos vacíos", () => {
    const base = [{ codigo: "A", cantidad: 1 }];
    expect(agregar(base, "B", 0)).toBe(base);
    expect(agregar(base, "B", -1)).toBe(base);
    expect(agregar(base, "B", 1.5)).toBe(base);
    expect(agregar(base, "B", Number.NaN)).toBe(base);
    expect(agregar(base, "   ", 1)).toBe(base);
  });

  it("no modifica el arreglo original", () => {
    const base = [{ codigo: "A", cantidad: 1 }];
    agregar(base, "A", 2);
    expect(base).toEqual([{ codigo: "A", cantidad: 1 }]);
  });
});

describe("cambiarCantidad", () => {
  const base = [
    { codigo: "A", cantidad: 2 },
    { codigo: "B", cantidad: 1 },
  ];

  it("fija la cantidad", () => {
    expect(cambiarCantidad(base, "A", 7)).toEqual([
      { codigo: "A", cantidad: 7 },
      { codigo: "B", cantidad: 1 },
    ]);
  });

  it("topa en el máximo", () => {
    expect(cambiarCantidad(base, "A", 1000)[0].cantidad).toBe(MAX_CANTIDAD);
  });

  it("con 0 o menos elimina la línea", () => {
    expect(cambiarCantidad(base, "A", 0)).toEqual([{ codigo: "B", cantidad: 1 }]);
    expect(cambiarCantidad(base, "A", -3)).toEqual([{ codigo: "B", cantidad: 1 }]);
  });

  it("si el código no existe, no cambia nada", () => {
    expect(cambiarCantidad(base, "Z", 5)).toEqual(base);
  });

  it("ignora valores que no son números", () => {
    expect(cambiarCantidad(base, "A", Number.NaN)).toBe(base);
    expect(cambiarCantidad(base, "A", Number.POSITIVE_INFINITY)).toBe(base);
  });

  it("trunca los decimales", () => {
    expect(cambiarCantidad(base, "A", 3.9)[0].cantidad).toBe(3);
  });
});

describe("quitar y totalUnidades", () => {
  const base = [
    { codigo: "A", cantidad: 2 },
    { codigo: "B", cantidad: 3 },
  ];

  it("quita una línea sin distinguir mayúsculas", () => {
    expect(quitar(base, "a")).toEqual([{ codigo: "B", cantidad: 3 }]);
  });

  it("quitar un código inexistente deja todo igual", () => {
    expect(quitar(base, "Z")).toEqual(base);
  });

  it("suma las unidades", () => {
    expect(totalUnidades(base)).toBe(5);
    expect(totalUnidades([])).toBe(0);
  });
});

describe("sanear", () => {
  it("conserva un carrito válido", () => {
    expect(sanear([{ codigo: "AC003", cantidad: 2 }])).toEqual([
      { codigo: "AC003", cantidad: 2 },
    ]);
  });

  it.each([undefined, null, 5, "texto", {}, true])(
    "devuelve vacío si no es un arreglo (%j)",
    (valor) => {
      expect(sanear(valor)).toEqual([]);
    },
  );

  it("descarta elementos con forma incorrecta", () => {
    expect(
      sanear([
        null,
        "AC003",
        42,
        [],
        { codigo: 5, cantidad: 1 },
        { codigo: "A" },
        { cantidad: 1 },
        { codigo: "B", cantidad: "2" },
        { codigo: "C", cantidad: 0 },
        { codigo: "D", cantidad: -1 },
        { codigo: "E", cantidad: 1.5 },
        { codigo: "F", cantidad: Number.NaN },
        { codigo: "   ", cantidad: 1 },
        { codigo: "OK", cantidad: 1 },
      ]),
    ).toEqual([{ codigo: "OK", cantidad: 1 }]);
  });

  it("normaliza los códigos", () => {
    expect(sanear([{ codigo: " ac 003 ", cantidad: 1 }])).toEqual([
      { codigo: "AC003", cantidad: 1 },
    ]);
  });

  it("une duplicados y respeta el tope de cantidad", () => {
    expect(
      sanear([
        { codigo: "A", cantidad: 2 },
        { codigo: "a", cantidad: 3 },
        { codigo: "B", cantidad: 90 },
        { codigo: "B", cantidad: 90 },
      ]),
    ).toEqual([
      { codigo: "A", cantidad: 5 },
      { codigo: "B", cantidad: MAX_CANTIDAD },
    ]);
  });

  it("topa una cantidad enorme", () => {
    expect(sanear([{ codigo: "A", cantidad: 10000 }])[0].cantidad).toBe(MAX_CANTIDAD);
  });

  it("respeta el tope de líneas", () => {
    const muchas = Array.from({ length: MAX_LINEAS + 20 }, (_, i) => ({
      codigo: `C${i}`,
      cantidad: 1,
    }));
    expect(sanear(muchas)).toHaveLength(MAX_LINEAS);
  });

  it("descarta códigos demasiado largos", () => {
    expect(sanear([{ codigo: "X".repeat(200), cantidad: 1 }])).toEqual([]);
  });

  it("ignora campos extra como un precio falso", () => {
    const [linea] = sanear([{ codigo: "A", cantidad: 1, precioCop: 1, nombre: "x" }]);
    expect(linea).toEqual({ codigo: "A", cantidad: 1 });
    expect(Object.keys(linea)).toEqual(["codigo", "cantidad"]);
  });
});
