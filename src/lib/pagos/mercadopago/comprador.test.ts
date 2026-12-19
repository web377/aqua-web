import { describe, expect, it } from "vitest";
import { armarItems, armarPayer, separarNombre, type DatosComprador } from "./comprador.ts";

const base: DatosComprador = {
  email: "cliente@correo.test",
  nombre: "Ana María Gómez Pérez",
  tipoDocumento: "CC",
  numeroDocumento: "1.234 567",
  telefono: "300 123 4567",
};

describe("separarNombre", () => {
  it("separa según la cantidad de palabras", () => {
    expect(separarNombre("Ana")).toEqual({ nombre: "Ana", apellido: null });
    expect(separarNombre("Ana Gómez")).toEqual({ nombre: "Ana", apellido: "Gómez" });
    expect(separarNombre("Ana Gómez Pérez")).toEqual({ nombre: "Ana", apellido: "Gómez Pérez" });
    expect(separarNombre("Ana María Gómez Pérez")).toEqual({ nombre: "Ana María", apellido: "Gómez Pérez" });
    expect(separarNombre("  Ana   Gómez ")).toEqual({ nombre: "Ana", apellido: "Gómez" });
  });
});

describe("armarPayer", () => {
  it("persona natural: individual, identificación y celular con indicativo 57", () => {
    const p = armarPayer(base);
    expect(p).toEqual({
      email: "cliente@correo.test",
      first_name: "Ana María",
      last_name: "Gómez Pérez",
      entity_type: "individual",
      identification: { type: "CC", number: "1.234567" },
      phone: { area_code: "57", number: "3001234567" },
    });
  });

  it("NIT: association y el nombre completo como razón social", () => {
    const p = armarPayer({ ...base, tipoDocumento: "NIT", nombre: "Hotel Los Llanos S.A.S.", numeroDocumento: "900123456-7" });
    expect(p.entity_type).toBe("association");
    expect(p.first_name).toBe("Hotel Los Llanos S.A.S.");
    expect(p.last_name).toBeUndefined();
    expect(p.identification).toEqual({ type: "NIT", number: "900123456-7" });
  });

  it("CE se envía como CE; un tipo desconocido no envía identificación", () => {
    expect(armarPayer({ ...base, tipoDocumento: "CE" }).identification?.type).toBe("CE");
    const otro = armarPayer({ ...base, tipoDocumento: "PAS" });
    expect(otro.identification).toBeUndefined();
    expect(otro.entity_type).toBe("individual");
  });

  it("recorta documento y teléfono a 20 caracteres", () => {
    const p = armarPayer({ ...base, numeroDocumento: "1".repeat(40), telefono: "3".repeat(40) });
    expect(p.identification?.number).toHaveLength(20);
    expect(p.phone?.number).toHaveLength(20);
  });

  it("sin celular no envía phone", () => {
    expect(armarPayer({ ...base, telefono: "" }).phone).toBeUndefined();
  });
});

describe("armarItems", () => {
  const articulos = [
    { nombre: "Cloro granulado", presentacion: "1 kg", aroma: null, cantidad: 2, precioUnitarioCop: 20000 },
    { nombre: "Jabón", presentacion: "Galón", aroma: "Lavanda", cantidad: 1, precioUnitarioCop: 15000 },
  ];

  it("envía los productos y una línea de domicilio cuando cuadra", () => {
    const items = armarItems({ numero: "AQ-1", totalCop: 60000, articulos, domicilioCop: 5000 });
    expect(items).toEqual([
      { title: "Cloro granulado - 1 kg", quantity: 2, unit_price: "20000", currency_id: "COP" },
      { title: "Jabón - Galón - Lavanda", quantity: 1, unit_price: "15000", currency_id: "COP" },
      { title: "Domicilio", quantity: 1, unit_price: "5000", currency_id: "COP" },
    ]);
  });

  it("sin domicilio no agrega la línea", () => {
    const items = armarItems({ numero: "AQ-1", totalCop: 55000, articulos, domicilioCop: 0 });
    expect(items).toHaveLength(2);
  });

  it("si la suma no cuadra con el total, vuelve al ítem único", () => {
    expect(armarItems({ numero: "AQ-1", totalCop: 99999, articulos, domicilioCop: 0 })).toEqual([
      { title: "Pedido AQ-1", quantity: 1, unit_price: "99999", currency_id: "COP" },
    ]);
  });

  it("sin productos o con datos inválidos vuelve al ítem único", () => {
    const unico = [{ title: "Pedido AQ-1", quantity: 1, unit_price: "1000", currency_id: "COP" }];
    expect(armarItems({ numero: "AQ-1", totalCop: 1000 })).toEqual(unico);
    expect(armarItems({ numero: "AQ-1", totalCop: 1000, articulos: [] })).toEqual(unico);
    const decimal = [{ ...articulos[0], cantidad: 0.5, precioUnitarioCop: 2000 }];
    expect(armarItems({ numero: "AQ-1", totalCop: 1000, articulos: decimal })).toEqual(unico);
  });

  it("recorta el título a 256 caracteres", () => {
    const largo = [{ nombre: "x".repeat(400), presentacion: "1", aroma: null, cantidad: 1, precioUnitarioCop: 1000 }];
    const [item] = armarItems({ numero: "AQ-1", totalCop: 1000, articulos: largo });
    expect(item.title.length).toBeLessThanOrEqual(256);
  });
});
