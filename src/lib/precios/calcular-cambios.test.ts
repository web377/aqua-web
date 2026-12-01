import { describe, expect, it } from "vitest";
import type { Referencia } from "../ribi/referencias.ts";
import { calcularCambiosDePrecio } from "./calcular-cambios.ts";
import type { VariantePrecio } from "./calcular-cambios.ts";

function referencia(parcial: Partial<Referencia> = {}): Referencia {
  return {
    idReferencia: "PSC001",
    referencia: "CLORO",
    iva: 19,
    precioVenta1: 10000,
    precioVenta2: 20000,
    precioVenta3: 30000,
    precioVenta4: 40000,
    precioVenta5: 50000,
    estado: true,
    ...parcial,
  };
}

function variante(parcial: Partial<VariantePrecio> = {}): VariantePrecio {
  return {
    codigo_ribi: "PSC001",
    precio_cop: null,
    iva_porcentaje: null,
    ...parcial,
  };
}

describe("calcularCambiosDePrecio", () => {
  it("aplica precio e IVA a una variante sin precio", () => {
    const r = calcularCambiosDePrecio([variante()], [referencia()], 1);
    expect(r.aplicar).toEqual([
      { codigo_ribi: "PSC001", precio_cop: 10000, iva_porcentaje: 19 },
    ]);
    expect(r.sinCambio).toBe(0);
  });

  it("cuenta como sin cambio lo que ya coincide", () => {
    const r = calcularCambiosDePrecio(
      [variante({ precio_cop: 10000, iva_porcentaje: 19 })],
      [referencia()],
      1,
    );
    expect(r.aplicar).toEqual([]);
    expect(r.sinCambio).toBe(1);
  });

  it("actualiza cuando cambia el precio y el IVA es igual", () => {
    const r = calcularCambiosDePrecio(
      [variante({ precio_cop: 9000, iva_porcentaje: 19 })],
      [referencia()],
      1,
    );
    expect(r.aplicar).toEqual([
      { codigo_ribi: "PSC001", precio_cop: 10000, iva_porcentaje: 19 },
    ]);
  });

  it("actualiza cuando cambia el IVA sin que cambie el precio", () => {
    const r = calcularCambiosDePrecio(
      [variante({ precio_cop: 10000, iva_porcentaje: 5 })],
      [referencia({ iva: 19 })],
      1,
    );
    expect(r.aplicar).toEqual([
      { codigo_ribi: "PSC001", precio_cop: 10000, iva_porcentaje: 19 },
    ]);
    expect(r.sinCambio).toBe(0);
  });

  it("actualiza el IVA cuando el precio coincide y el IVA estaba en null", () => {
    const r = calcularCambiosDePrecio(
      [variante({ precio_cop: 10000, iva_porcentaje: null })],
      [referencia()],
      1,
    );
    expect(r.aplicar).toHaveLength(1);
  });

  it("usa la lista indicada (lista 3 en vez de 1)", () => {
    const r = calcularCambiosDePrecio([variante()], [referencia()], 3);
    expect(r.aplicar[0].precio_cop).toBe(30000);
  });

  it("rechaza una lista fuera de 1 a 5", () => {
    expect(() => calcularCambiosDePrecio([], [], 0)).toThrow();
    expect(() => calcularCambiosDePrecio([], [], 6)).toThrow();
    expect(() => calcularCambiosDePrecio([], [], 1.5)).toThrow();
  });

  it("reporta variantes sin referencia en Ribi", () => {
    const r = calcularCambiosDePrecio(
      [variante({ codigo_ribi: "XYZ999" })],
      [referencia()],
      1,
    );
    expect(r.noEncontradas).toEqual(["XYZ999"]);
    expect(r.aplicar).toEqual([]);
  });

  it("compara códigos sin espacios y sin distinguir mayúsculas", () => {
    const r = calcularCambiosDePrecio(
      [variante({ codigo_ribi: " psc 001 " })],
      [referencia({ idReferencia: "PSC001" })],
      1,
    );
    expect(r.noEncontradas).toEqual([]);
    expect(r.aplicar).toEqual([
      { codigo_ribi: " psc 001 ", precio_cop: 10000, iva_porcentaje: 19 },
    ]);
  });

  describe("precio inválido", () => {
    it.each([
      ["cero", 0],
      ["negativo", -5],
      ["decimal", 10000.5],
      ["null", null],
    ])("reporta un precio %s y no lo aplica", (_nombre, valor) => {
      const r = calcularCambiosDePrecio(
        [variante()],
        [referencia({ precioVenta1: valor })],
        1,
      );
      expect(r.precioInvalido).toEqual(["PSC001"]);
      expect(r.aplicar).toEqual([]);
    });

    it("no se deja engañar por un precio de otra lista", () => {
      const r = calcularCambiosDePrecio(
        [variante()],
        [referencia({ precioVenta1: 0, precioVenta2: 20000 })],
        1,
      );
      expect(r.precioInvalido).toEqual(["PSC001"]);
    });

    it("reporta un IVA que no se puede usar", () => {
      const r = calcularCambiosDePrecio(
        [variante()],
        [referencia({ iva: null })],
        1,
      );
      expect(r.precioInvalido).toEqual(["PSC001"]);
      expect(r.aplicar).toEqual([]);
    });
  });

  describe("cambio grande", () => {
    it("separa un cambio de más del 50 % y no lo aplica", () => {
      const r = calcularCambiosDePrecio(
        [variante({ precio_cop: 10000, iva_porcentaje: 19 })],
        [referencia({ precioVenta1: 15001 })],
        1,
      );
      expect(r.cambioGrande).toEqual([
        { codigo_ribi: "PSC001", anterior: 10000, nuevo: 15001 },
      ]);
      expect(r.aplicar).toEqual([]);
      expect(r.sinCambio).toBe(0);
    });

    it("detecta también una baja de más del 50 %", () => {
      const r = calcularCambiosDePrecio(
        [variante({ precio_cop: 10000, iva_porcentaje: 19 })],
        [referencia({ precioVenta1: 4999 })],
        1,
      );
      expect(r.cambioGrande).toHaveLength(1);
    });

    it("acepta un cambio de exactamente 50 %", () => {
      const r = calcularCambiosDePrecio(
        [variante({ precio_cop: 10000, iva_porcentaje: 19 })],
        [referencia({ precioVenta1: 15000 })],
        1,
      );
      expect(r.cambioGrande).toEqual([]);
      expect(r.aplicar).toHaveLength(1);
    });

    it("no aplica cambio grande cuando no hay precio anterior", () => {
      const r = calcularCambiosDePrecio(
        [variante({ precio_cop: null })],
        [referencia({ precioVenta1: 999999 })],
        1,
      );
      expect(r.cambioGrande).toEqual([]);
      expect(r.aplicar).toHaveLength(1);
    });
  });

  it("reporta las inactivas en Ribi pero igual les actualiza el precio", () => {
    const r = calcularCambiosDePrecio(
      [variante()],
      [referencia({ estado: false })],
      1,
    );
    expect(r.inactivasEnRibi).toEqual(["PSC001"]);
    expect(r.aplicar).toHaveLength(1);
  });

  it("mezcla varios casos a la vez", () => {
    const r = calcularCambiosDePrecio(
      [
        variante({ codigo_ribi: "A", precio_cop: 100, iva_porcentaje: 19 }),
        variante({ codigo_ribi: "B" }),
        variante({ codigo_ribi: "C" }),
      ],
      [
        referencia({ idReferencia: "A", precioVenta1: 100 }),
        referencia({ idReferencia: "B", precioVenta1: 200 }),
      ],
      1,
    );
    expect(r.sinCambio).toBe(1);
    expect(r.aplicar.map((c) => c.codigo_ribi)).toEqual(["B"]);
    expect(r.noEncontradas).toEqual(["C"]);
  });
});
