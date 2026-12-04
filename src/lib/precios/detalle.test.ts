import { describe, expect, it } from "vitest";
import { formatVariacion } from "../format.ts";
import { detalleDeSincronizacion, filtrarFilas, variacionDe } from "./detalle.ts";
import { calcularSincronizacion, datosParaAplicar } from "./sincronizacion.ts";

const variante = (codigo_ribi: string, precio_cop: number | null, ribi_activa?: boolean) => ({
  codigo_ribi,
  precio_cop,
  iva_porcentaje: 19,
  ribi_activa,
});
const iva = (codigo: string, valor: number, activa = true) => ({ codigo, iva: valor, activa });

describe("variación", () => {
  it("es una fracción del precio actual, o null si falta un precio", () => {
    expect(variacionDe(100, 125)).toBe(0.25);
    expect(variacionDe(100, 50)).toBe(-0.5);
    expect(variacionDe(null, 50)).toBeNull();
    expect(variacionDe(0, 50)).toBeNull();
    expect(variacionDe(100, null)).toBeNull();
  });

  it("se muestra con signo", () => {
    expect(formatVariacion(0.25).replace(/\s/g, "")).toBe("+25%");
    expect(formatVariacion(-0.5).replace(/\s/g, "")).toBe("-50%");
  });
});

describe("detalleDeSincronizacion", () => {
  const calculo = calcularSincronizacion(
    [
      variante("POCO", 100),
      variante("BAJA", 100),
      variante("NUEVO", null),
      variante("CERO", 100),
      variante("OCHO", 100),
      variante("MUCHO", 100),
    ],
    [
      { codigo: "POCO", precio: 110 },
      { codigo: "BAJA", precio: 60 },
      { codigo: "NUEVO", precio: 500 },
      { codigo: "CERO", precio: 0 },
      { codigo: "OCHO", precio: 120 },
      { codigo: "MUCHO", precio: 300 },
    ],
    [iva("POCO", 19), iva("OCHO", 8)],
  );
  const fichas = new Map([
    ["POCO", { producto: "Ácido", detalle: "Galón", precio: 100 }],
    ["BAJA", { producto: "Cloro", detalle: "Litro", precio: 100 }],
    ["OCHO", { producto: "Jabón", detalle: "Litro · Limón", precio: 100 }],
  ]);
  const detalle = detalleDeSincronizacion(calculo, fichas);

  it("ordena de mayor a menor variación y deja al final lo que no la tiene", () => {
    expect(detalle.cambios.map((f) => f.codigo)).toEqual(["BAJA", "OCHO", "POCO", "CERO", "NUEVO"]);
    expect(detalle.retenidos.map((f) => f.codigo)).toEqual(["MUCHO"]);
  });

  it("sin precio e IVA no utilizable llevan precio actual y nuevo", () => {
    expect(detalle.sinPrecio[0]).toMatchObject({ codigo: "CERO", nuevo: null });
    expect(detalle.sinIva.find((f) => f.codigo === "OCHO")).toMatchObject({
      producto: "Jabón",
      detalle: "Litro · Limón",
      anterior: 100,
      nuevo: 120,
      variacion: 0.2,
    });
  });

  it("busca por nombre sin tildes o por código", () => {
    expect(filtrarFilas(detalle.cambios, "acido").map((f) => f.codigo)).toEqual(["POCO"]);
    expect(filtrarFilas(detalle.cambios, "limon").map((f) => f.codigo)).toEqual(["OCHO"]);
    expect(filtrarFilas(detalle.cambios, "baj").map((f) => f.codigo)).toEqual(["BAJA"]);
    expect(filtrarFilas(detalle.cambios, "")).toHaveLength(5);
  });
});

describe("referencias inactivas en Ribi", () => {
  // Relleno activo: así las dos que se apagan no llegan al freno del 10 %.
  const otras = Array.from({ length: 20 }, (_, i) => `OTRA${i}`);
  const calculo = calcularSincronizacion(
    [
      variante("ACTIVA", 100, true),
      variante("SE_APAGA", 100, true),
      variante("NO_EXISTE", 100),
      variante("VUELVE", 100, false),
      variante("SIGUE_APAGADA", 100, false),
      ...otras.map((codigo) => variante(codigo, 100)),
    ],
    [],
    [
      iva("ACTIVA", 19),
      iva("SE_APAGA", 19, false),
      iva("vuelve ", 19),
      iva("SIGUE_APAGADA", 19, false),
      ...otras.map((c) => iva(c, 19)),
    ],
  );

  it("marca las inactivas o desaparecidas y reactiva las que vuelven", () => {
    expect(calculo.activas).toEqual([
      { codigo_ribi: "SE_APAGA", activa: false },
      { codigo_ribi: "NO_EXISTE", activa: false },
      { codigo_ribi: "VUELVE", activa: true },
    ]);
    expect(datosParaAplicar(calculo, "id", "cron").activas).toEqual(calculo.activas);
  });
});
