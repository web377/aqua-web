import { describe, expect, it } from "vitest";
import { formatCOP, formatDate, formatFechaHora, formatHora, formatHorario } from "./format";

// Se compara contra Intl y no contra texto escrito a mano: Intl usa espacios
// no separables y cambiarían de versión a versión.
const esperadoCOP = (valor: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(valor);

describe("formatCOP", () => {
  it.each([0, 4700, 485000, 1250000])("formatea %i", (valor) => {
    expect(formatCOP(valor)).toBe(esperadoCOP(valor));
  });

  it("no muestra decimales", () => {
    expect(formatCOP(485000)).not.toMatch(/,\d/);
  });

  it("lanza error con valores negativos", () => {
    expect(() => formatCOP(-1)).toThrow();
  });

  it("lanza error con valores no finitos", () => {
    expect(() => formatCOP(Number.NaN)).toThrow();
    expect(() => formatCOP(Number.POSITIVE_INFINITY)).toThrow();
  });
});

describe("formatDate", () => {
  // 03:30 UTC del 27 es 22:30 del 26 en Bogotá (UTC-5): la zona horaria importa.
  const instante = "2026-11-27T03:30:00Z";

  it("usa la zona America/Bogota en estilo corto", () => {
    const esperado = new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(instante));
    expect(formatDate(instante)).toBe(esperado);
    expect(formatDate(instante)).toContain("26");
  });

  it("usa la zona America/Bogota en estilo largo", () => {
    const esperado = new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(instante));
    expect(formatDate(instante, "larga")).toBe(esperado);
    expect(formatDate(instante, "larga")).toContain("26");
    expect(formatDate(instante, "larga")).toContain("noviembre");
  });

  it("acepta objetos Date", () => {
    expect(formatDate(new Date(instante))).toBe(formatDate(instante));
  });

  it("lanza error con fechas no válidas", () => {
    expect(() => formatDate("no es una fecha")).toThrow();
  });
});

describe("formatHora", () => {
  // Los espacios de Intl pueden ser no separables según la versión de ICU:
  // se normalizan antes de comparar con el texto esperado.
  const normalizado = (texto: string) => texto.replace(/\s/g, " ");

  it.each([
    ["08:00", "8:00 a. m."],
    ["17:00", "5:00 p. m."],
    ["12:30", "12:30 p. m."],
    ["00:00", "12:00 a. m."],
    ["12:00", "12:00 p. m."],
    ["23:59", "11:59 p. m."],
  ])("formatea %s como %s", (hora, esperado) => {
    expect(normalizado(formatHora(hora))).toBe(esperado);
  });

  it("usa Intl en es-CO", () => {
    const esperado = new Intl.DateTimeFormat("es-CO", {
      timeZone: "UTC",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(Date.UTC(1970, 0, 1, 17, 0)));
    expect(formatHora("17:00")).toBe(esperado);
  });

  it.each(["8:00", "24:00", "12:60", "", "abc", "08:00:00"])(
    "lanza error con %j",
    (hora) => {
      expect(() => formatHora(hora)).toThrow();
    },
  );
});

describe("formatHorario", () => {
  it("une apertura y cierre con una raya", () => {
    expect(formatHorario({ abre: "08:00", cierra: "17:00" })).toBe(
      `${formatHora("08:00")} – ${formatHora("17:00")}`,
    );
  });

  it("dice Cerrado si no hay horario", () => {
    expect(formatHorario({ abre: null, cierra: null })).toBe("Cerrado");
    expect(formatHorario({ abre: "08:00", cierra: null })).toBe("Cerrado");
  });
});

describe("formatFechaHora", () => {
  it("usa la hora de Bogotá, no la UTC", () => {
    // 03:30 UTC del 2 de diciembre son las 10:30 p. m. del 1 en Bogotá.
    const texto = formatFechaHora("2026-12-02T03:30:00Z").replace(/\s/g, " ");
    expect(texto).toBe("01/12/2026, 10:30 p. m.");
  });
});
