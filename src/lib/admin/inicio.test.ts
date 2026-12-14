import { describe, expect, it } from "vitest";
import { diasHabilesDesde, pqrPorVencer, resumenDelDia, saludo } from "./inicio";

const bogota = (texto: string) => new Date(`${texto}-05:00`);

describe("saludo", () => {
  it.each([
    ["04:59", "Buenas noches"],
    ["05:00", "Buenos días"],
    ["11:59", "Buenos días"],
    ["12:00", "Buenas tardes"],
    ["18:59", "Buenas tardes"],
    ["19:00", "Buenas noches"],
  ])("a las %s de Colombia: %s", (hora, texto) => {
    expect(saludo(bogota(`2026-12-14T${hora}:00`))).toBe(texto);
  });
});

describe("PQR por vencer", () => {
  it("cuenta de lunes a viernes, sin el día en que llegó", () => {
    const viernes = bogota("2026-12-04T23:00:00");
    expect(diasHabilesDesde(viernes, bogota("2026-12-06T10:00:00"))).toBe(0);
    expect(diasHabilesDesde(viernes, bogota("2026-12-07T00:30:00"))).toBe(1);
    expect(diasHabilesDesde(viernes, bogota("2026-12-14T09:00:00"))).toBe(6);
  });

  it("avisa cuando quedan 5 días hábiles o menos", () => {
    const lunes = bogota("2026-12-14T09:00:00").toISOString();
    expect(pqrPorVencer(lunes, bogota("2026-12-25T09:00:00"))).toBe(false);
    expect(pqrPorVencer(lunes, bogota("2026-12-28T09:00:00"))).toBe(true);
  });
});

describe("resumenDelDia", () => {
  const nada = { porConfirmar: 0, porDespachar: 0, pqrAbiertas: 0, errorRibi: 0 };

  it("sin pendientes", () => {
    expect(resumenDelDia(nada)).toBe("Todo al día. ¡Buen trabajo!");
  });

  it("con un solo tipo de pendiente", () => {
    expect(resumenDelDia({ ...nada, porConfirmar: 3 })).toBe(
      "Tienes 3 pedidos esperando confirmación de pago.",
    );
    expect(resumenDelDia({ ...nada, porConfirmar: 1 })).toBe(
      "Tienes 1 pedido esperando confirmación de pago.",
    );
  });

  it("con varios", () => {
    expect(resumenDelDia({ ...nada, porConfirmar: 2, pqrAbiertas: 1 })).toBe(
      "Tienes 2 pagos por confirmar y 1 PQR abierta.",
    );
  });

  it("no dice que todo está al día si falló una consulta", () => {
    expect(resumenDelDia({ ...nada, errorRibi: null })).toMatch(/^No pudimos/);
  });
});
