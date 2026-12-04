import { describe, expect, it } from "vitest";
import { alturasDeBarras, calcularEstadisticas, textoVariacion } from "./estadisticas";

const crudo = {
  ventas_mes: 300000,
  pedidos_pagados_mes: 4,
  ventas_mes_anterior: 200000,
  pedidos_creados_mes: 7,
  creados_pagados_mes: 3,
  por_dia: [
    { dia: "2026-12-03", total: 0 },
    { dia: "2026-12-04", total: 300000 },
  ],
  mas_vendidos: [{ nombre: "Cloro", unidades: 12 }],
};

describe("calcularEstadisticas", () => {
  // ventas_mes_anterior ya llega recortado al mismo período desde la función SQL.
  it("calcula la variación frente al mismo período y el ticket promedio", () => {
    const e = calcularEstadisticas(crudo);
    expect(e.variacion).toBe(50);
    expect(e.ticketPromedio).toBe(75000);
    expect(e.pedidosCreados).toBe(7);
    expect(e.creadosPagados).toBe(3);
    expect(e.masVendidos).toEqual([{ nombre: "Cloro", unidades: 12 }]);
  });

  it("da una variación negativa y redondeada", () => {
    expect(calcularEstadisticas({ ...crudo, ventas_mes: 133333 }).variacion).toBe(-33);
  });

  it("no divide por cero sin ventas", () => {
    const e = calcularEstadisticas({
      ...crudo,
      ventas_mes: 0,
      pedidos_pagados_mes: 0,
      ventas_mes_anterior: 0,
    });
    expect(e.variacion).toBeNull();
    expect(e.ticketPromedio).toBeNull();
  });

  it("deja como máximo 5 productos", () => {
    const muchos = Array.from({ length: 8 }, (_, i) => ({ nombre: `P${i}`, unidades: 8 - i }));
    expect(calcularEstadisticas({ ...crudo, mas_vendidos: muchos }).masVendidos).toHaveLength(5);
  });

  it("rechaza una respuesta que no sirve", () => {
    expect(() => calcularEstadisticas(null)).toThrow("estadisticas_invalidas");
    expect(() => calcularEstadisticas({ ...crudo, por_dia: null })).toThrow();
  });
});

describe("textoVariacion", () => {
  it("dice que compara contra el mismo período del mes anterior", () => {
    const referencia = "vs. mismo período del mes anterior";
    expect(textoVariacion(50)).toEqual({ cambio: "50 % más", referencia });
    expect(textoVariacion(-33)).toEqual({ cambio: "33 % menos", referencia });
    expect(textoVariacion(0)).toEqual({ cambio: "0 % de cambio", referencia });
  });

  it("avisa cuando ese período no tuvo ventas", () => {
    expect(textoVariacion(null)).toEqual({
      cambio: null,
      referencia: "Sin ventas en el mismo período del mes anterior.",
    });
  });
});

describe("alturasDeBarras", () => {
  it("escala contra el día de más ventas y no esconde los pequeños", () => {
    expect(alturasDeBarras([{ total: 0 }, { total: 1 }, { total: 500 }, { total: 1000 }])).toEqual([
      0, 0.02, 0.5, 1,
    ]);
    expect(alturasDeBarras([{ total: 0 }])).toEqual([0]);
  });
});
