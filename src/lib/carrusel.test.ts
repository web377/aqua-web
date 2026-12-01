import { describe, expect, it } from "vitest";
import { indiceAnterior, indiceSiguiente } from "./carrusel";

describe("indiceSiguiente", () => {
  it("avanza y vuelve al principio al final", () => {
    expect(indiceSiguiente(0, 3)).toBe(1);
    expect(indiceSiguiente(2, 3)).toBe(0);
  });
  it("con un solo banner se queda en 0", () => {
    expect(indiceSiguiente(0, 1)).toBe(0);
  });
  it("sin banners devuelve 0", () => {
    expect(indiceSiguiente(0, 0)).toBe(0);
  });
});

describe("indiceAnterior", () => {
  it("retrocede y vuelve al final desde el principio", () => {
    expect(indiceAnterior(2, 3)).toBe(1);
    expect(indiceAnterior(0, 3)).toBe(2);
  });
  it("con un solo banner se queda en 0", () => {
    expect(indiceAnterior(0, 1)).toBe(0);
  });
  it("sin banners devuelve 0", () => {
    expect(indiceAnterior(0, 0)).toBe(0);
  });
});
