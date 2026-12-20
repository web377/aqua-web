import { describe, expect, it } from "vitest";
import { acotar, descripcionConEjemplos, MAXIMO_DESCRIPCION } from "./descripcion";

describe("descripcionConEjemplos", () => {
  it("agrega ejemplos mientras quepan", () => {
    expect(descripcionConEjemplos("Base", ["a", "b"], 50)).toBe("Base: a, b.");
  });

  it("deja por fuera el ejemplo que se pasaría del máximo", () => {
    const r = descripcionConEjemplos("Base", ["corto", "x".repeat(60)], 30);
    expect(r).toBe("Base: corto.");
  });

  it("sin ejemplos que quepan, solo la base", () => {
    expect(descripcionConEjemplos("Base", ["x".repeat(60)], 30)).toBe("Base.");
  });

  it("nunca pasa del máximo por defecto", () => {
    const r = descripcionConEjemplos("y".repeat(40), Array(30).fill("producto largo de prueba"));
    expect(r.length).toBeLessThanOrEqual(MAXIMO_DESCRIPCION);
  });
});

describe("acotar", () => {
  it("no toca un texto corto", () => {
    expect(acotar("Hola  mundo")).toBe("Hola mundo");
  });

  it("corta en un espacio y cierra con puntos suspensivos", () => {
    const r = acotar("uno dos tres cuatro cinco", 14);
    expect(r).toBe("uno dos tres…");
    expect(r.length).toBeLessThanOrEqual(14);
  });
});
