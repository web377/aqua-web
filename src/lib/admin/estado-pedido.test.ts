import { describe, expect, it } from "vitest";
import {
  esBusquedaPorDigitos,
  estadoVisible,
  interpretarBusqueda,
  leerFiltros,
  textoDomicilio,
  tiempoRestante,
  urlLista,
} from "./estado-pedido";

const AHORA = new Date("2026-12-02T15:00:00Z");
const en = (minutos: number) =>
  new Date(AHORA.getTime() + minutos * 60_000).toISOString();

describe("estadoVisible", () => {
  it("un pendiente con el plazo cumplido se ve vencido", () => {
    expect(
      estadoVisible({ estado: "pendiente_pago", vence_en: en(-1) }, AHORA),
    ).toBe("vencido");
  });

  it("un pendiente vigente sigue pendiente", () => {
    expect(
      estadoVisible({ estado: "pendiente_pago", vence_en: en(1) }, AHORA),
    ).toBe("pendiente_pago");
    expect(
      estadoVisible({ estado: "pendiente_pago", vence_en: en(0) }, AHORA),
    ).toBe("pendiente_pago");
  });

  it("los demás estados no cambian aunque el plazo haya pasado", () => {
    expect(estadoVisible({ estado: "pagado", vence_en: en(-100) }, AHORA)).toBe(
      "pagado",
    );
  });
});

describe("tiempoRestante", () => {
  it("en horas", () => {
    expect(tiempoRestante(en(18 * 60 + 59), AHORA)).toBe("Vence en 18 h");
    expect(tiempoRestante(en(60), AHORA)).toBe("Vence en 1 h");
  });

  it("en minutos", () => {
    expect(tiempoRestante(en(40), AHORA)).toBe("Vence en 40 min");
    expect(tiempoRestante(en(0.5), AHORA)).toBe("Vence en 1 min");
  });

  it("vencido devuelve null", () => {
    expect(tiempoRestante(en(0), AHORA)).toBeNull();
    expect(tiempoRestante(en(-5), AHORA)).toBeNull();
  });
});

describe("leerFiltros", () => {
  it("acepta valores válidos", () => {
    expect(
      leerFiltros({ pestana: "pagados", q: " AQ-2026-000001 ", pagina: "3" }),
    ).toEqual({ pestana: "pagados", q: "AQ-2026-000001", pagina: 3 });
  });

  it("sin parámetros o con valores inválidos usa los valores por defecto", () => {
    const porDefecto = { pestana: "por_confirmar", q: "", pagina: 1 };
    expect(leerFiltros({})).toEqual(porDefecto);
    for (const pagina of ["0", "-1", "1.5", "abc", "9999999999"]) {
      expect(leerFiltros({ pestana: "otra", pagina })).toEqual(porDefecto);
    }
  });

  it("ignora la búsqueda con caracteres prohibidos", () => {
    for (const q of [
      "a,b",
      "123.4",
      "x)or(1",
      "%",
      "*",
      "ana pérez",
      "a@b.co",
      "1".repeat(41),
    ]) {
      expect(leerFiltros({ q }).q).toBe("");
    }
  });

  it("de la URL solo toma un número de pedido completo", () => {
    expect(leerFiltros({ q: "aq-2026-000012" })).toEqual({
      pestana: "por_confirmar",
      q: "AQ-2026-000012",
      pagina: 1,
    });
  });

  it("marca como rechazada una búsqueda con dígitos u otro texto", () => {
    for (const q of [
      "1018456789",
      "000012",
      "AQ-",
      "AQ-2026-12",
      "AQ-2026-0000012",
      "AQ-2026-000012x",
      "perez",
    ]) {
      const filtros = leerFiltros({ q });
      expect(filtros.q).toBe("");
      expect(filtros.qRechazada).toBe(true);
    }
  });

  it("sin búsqueda no hay rechazo", () => {
    expect(leerFiltros({}).qRechazada).toBeUndefined();
    expect(leerFiltros({ q: "  " }).qRechazada).toBeUndefined();
  });

  it("si un parámetro llega repetido toma el primero", () => {
    expect(leerFiltros({ pestana: ["todos", "pagados"] }).pestana).toBe("todos");
  });
});

describe("interpretarBusqueda y urlLista", () => {
  it("distingue número de pedido de dígitos", () => {
    expect(interpretarBusqueda("aq-2026-000001")).toEqual({
      tipo: "numero",
      valor: "AQ-2026-000001",
    });
    expect(interpretarBusqueda("1018456789")).toEqual({
      tipo: "digitos",
      valor: "1018456789",
    });
    expect(interpretarBusqueda("abc")).toBeNull();
    expect(interpretarBusqueda("")).toBeNull();
  });

  it("arma la URL sin parámetros vacíos", () => {
    expect(urlLista({ pestana: "todos", q: "", pagina: 1 })).toBe(
      "/admin/pedidos?pestana=todos",
    );
    expect(urlLista({ pestana: "todos", pagina: 2 })).toBe(
      "/admin/pedidos?pestana=todos&pagina=2",
    );
  });
});

describe("esBusquedaPorDigitos", () => {
  it("acepta de 5 a 15 dígitos", () => {
    expect(esBusquedaPorDigitos("12345")).toBe(true);
    expect(esBusquedaPorDigitos("123456789012345")).toBe(true);
  });

  it("rechaza lo demás", () => {
    for (const q of ["", "1234", "1".repeat(16), "12345a", "123 45", "123-45", "AQ-12345"]) {
      expect(esBusquedaPorDigitos(q)).toBe(false);
    }
  });
});

describe("textoDomicilio", () => {
  it("según el método de entrega", () => {
    expect(textoDomicilio("recoger_en_tienda", 0)).toBe("Recoge en tienda");
    expect(textoDomicilio("envio_otra_ciudad", 0)).toBe("Flete por coordinar");
    expect(textoDomicilio("domicilio", 0)).toBe("Gratis");
    expect(textoDomicilio("domicilio", 8000)).toContain("8.000");
  });
});
