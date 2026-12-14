import { describe, expect, it } from "vitest";
import { business } from "../../../content/business";
import type { ResultadoZona } from "./buscar-zona";
import { calcularDomicilio } from "./calcular";

const conTarifa: ResultadoZona = {
  estado: "con_tarifa",
  zonaId: "kirpas",
  tarifa: 15000,
  porTolerancia: false,
};

describe("calcularDomicilio", () => {
  it("el umbral sale de business.domicilioGratisDesde", () => {
    expect(business.domicilioGratisDesde).toBe(150000);
  });

  it("149.999 con tarifa 15.000 cobra el domicilio", () => {
    expect(calcularDomicilio(149999, conTarifa)).toEqual({
      modalidad: "domicilio",
      valor: 15000,
      gratis: false,
    });
  });

  it("150.000 es gratis", () => {
    expect(calcularDomicilio(150000, conTarifa)).toEqual({
      modalidad: "domicilio",
      valor: 0,
      gratis: true,
    });
  });

  it("más de 150.000 también es gratis, con cualquier tarifa", () => {
    const cara: ResultadoZona = { ...conTarifa, tarifa: 25000 };
    expect(calcularDomicilio(500000, cara)).toEqual({
      modalidad: "domicilio",
      valor: 0,
      gratis: true,
    });
  });

  it("una zona encontrada por tolerancia se trata igual", () => {
    expect(
      calcularDomicilio(1000, { ...conTarifa, porTolerancia: true }),
    ).toEqual({ modalidad: "domicilio", valor: 15000, gratis: false });
  });

  it("sin_cobertura → solo_recoger, aunque el subtotal supere el umbral", () => {
    const sin: ResultadoZona = {
      estado: "sin_cobertura",
      zonaId: "guatiquia",
      porTolerancia: false,
    };
    expect(calcularDomicilio(10000, sin)).toEqual({ modalidad: "solo_recoger" });
    expect(calcularDomicilio(900000, sin)).toEqual({ modalidad: "solo_recoger" });
  });

  it("fuera_de_zonas → solo_recoger, aunque el subtotal supere el umbral", () => {
    const fuera: ResultadoZona = { estado: "fuera_de_zonas" };
    expect(calcularDomicilio(10000, fuera)).toEqual({ modalidad: "solo_recoger" });
    expect(calcularDomicilio(900000, fuera)).toEqual({ modalidad: "solo_recoger" });
  });
});
