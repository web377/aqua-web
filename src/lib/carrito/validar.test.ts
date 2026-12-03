import { describe, expect, it } from "vitest";
import type { Producto } from "../catalogo/tipos";
import { validarCarrito } from "./validar";

const catalogo: Producto[] = [
  {
    slug: "acido-muriatico",
    nombre: "Ácido muriático",
    descripcion: null,
    imagenPath: null,
    destacado: false,
    nuevo: false,
    ordenDestacado: 0,
    ordenNuevo: 0,
    linea: { slug: "quimicos", nombre: "Químicos" },
    variantes: [
      { codigo: "AC001", presentacion: "500 ml", aroma: null, precioCop: 2900, disponible: true, orden: 0 },
      { codigo: "AC003", presentacion: "Galón", aroma: null, precioCop: 14800, disponible: true, orden: 1 },
      { codigo: "AC004", presentacion: "Garrafa", aroma: null, precioCop: 74200, disponible: false, orden: 2 },
    ],
  },
  {
    slug: "ambientador",
    nombre: "Ambientador",
    descripcion: null,
    imagenPath: null,
    destacado: false,
    nuevo: false,
    ordenDestacado: 0,
    ordenNuevo: 0,
    linea: { slug: "aseo", nombre: "Aseo" },
    variantes: [
      { codigo: "AMB001", presentacion: "Galón", aroma: "Canela", precioCop: 9300, disponible: true, orden: 0 },
      { codigo: "AMB002", presentacion: "Galón", aroma: "Pino", precioCop: null, disponible: true, orden: 1 },
    ],
  },
];

describe("validarCarrito", () => {
  it("calcula precio y subtotal con los precios del servidor", () => {
    const r = validarCarrito(catalogo, [
      { codigo: "AC003", cantidad: 2 },
      { codigo: "AMB001", cantidad: 1 },
    ]);
    expect(r.lineas[0]).toEqual({
      codigo: "AC003",
      cantidad: 2,
      estado: "ok",
      producto: { slug: "acido-muriatico", nombre: "Ácido muriático" },
      presentacion: "Galón",
      aroma: null,
      precioCop: 14800,
      subtotalCop: 29600,
    });
    expect(r.lineas[1].aroma).toBe("Canela");
    expect(r.subtotalCop).toBe(29600 + 9300);
  });

  it("marca como agotada una variante no disponible y no la suma", () => {
    const r = validarCarrito(catalogo, [{ codigo: "AC004", cantidad: 1 }]);
    expect(r.lineas[0].estado).toBe("agotado");
    expect(r.lineas[0].precioCop).toBeNull();
    expect(r.lineas[0].subtotalCop).toBeNull();
    expect(r.lineas[0].producto?.slug).toBe("acido-muriatico");
    expect(r.subtotalCop).toBe(0);
  });

  it("marca como sin precio una variante sin precio", () => {
    const r = validarCarrito(catalogo, [{ codigo: "AMB002", cantidad: 3 }]);
    expect(r.lineas[0].estado).toBe("sin_precio");
    expect(r.lineas[0].precioCop).toBeNull();
    expect(r.lineas[0].subtotalCop).toBeNull();
    expect(r.subtotalCop).toBe(0);
  });

  it("marca como inexistente un código desconocido", () => {
    const r = validarCarrito(catalogo, [{ codigo: "NOEXISTE", cantidad: 1 }]);
    expect(r.lineas[0]).toEqual({
      codigo: "NOEXISTE",
      cantidad: 1,
      estado: "no_existe",
      producto: null,
      presentacion: null,
      aroma: null,
      precioCop: null,
      subtotalCop: null,
    });
  });

  it("el total solo cuenta las líneas ok", () => {
    const r = validarCarrito(catalogo, [
      { codigo: "AC001", cantidad: 3 },
      { codigo: "AC004", cantidad: 5 },
      { codigo: "AMB002", cantidad: 5 },
      { codigo: "XXX", cantidad: 5 },
    ]);
    expect(r.subtotalCop).toBe(2900 * 3);
    expect(r.lineas.map((l) => l.estado)).toEqual([
      "ok",
      "agotado",
      "sin_precio",
      "no_existe",
    ]);
  });

  it("devuelve vacío para un carrito vacío", () => {
    expect(validarCarrito(catalogo, [])).toEqual({ lineas: [], subtotalCop: 0 });
  });

  it("conserva el orden de las líneas", () => {
    const r = validarCarrito(catalogo, [
      { codigo: "AMB001", cantidad: 1 },
      { codigo: "AC001", cantidad: 1 },
    ]);
    expect(r.lineas.map((l) => l.codigo)).toEqual(["AMB001", "AC001"]);
  });
});
