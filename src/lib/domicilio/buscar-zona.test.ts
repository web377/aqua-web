import { describe, expect, it } from "vitest";
import datosReales from "../../../data/zonas-domicilio.json";
import {
  TOLERANCIA_METROS,
  buscarZona,
  esCoordenadaValida,
  validarZonas,
} from "./buscar-zona";

const zonasReales = validarZonas(datosReales);

describe("buscarZona con las zonas reales", () => {
  it("tiene 21 zonas válidas", () => {
    expect(zonasReales).toHaveLength(21);
  });

  it.each([
    ["la tienda", 4.15284, -73.629379, 8000],
    ["centro de la zona base", 4.1625, -73.6645, 8000],
    ["base + kirpas: gana la mayor", 4.117, -73.6105, 15000],
    ["balmoral / rubí", 4.101, -73.628, 18000],
    ["kirpas + baru-y-apiay", 4.11, -73.5775, 25000],
    ["cairo y vanguardia", 4.176, -73.6385, 25000],
  ])("%s → con_tarifa %i", (_nombre, lat, lng, tarifa) => {
    const r = buscarZona(lat, lng, zonasReales);
    expect(r.estado).toBe("con_tarifa");
    if (r.estado === "con_tarifa") {
      expect(r.tarifa).toBe(tarifa);
      expect(r.porTolerancia).toBe(false);
    }
  });

  it.each([
    ["base + guatiquia", 4.156, -73.6305, "guatiquia"],
    ["13-de-mayo + reliquia-y-brillante: la zona con tarifa NO gana", 4.1265, -73.542, "13-de-mayo"],
    ["camino-ganadero + rubi: la zona con tarifa NO gana", 4.103, -73.634, "camino-ganadero"],
  ])("%s → sin_cobertura", (_nombre, lat, lng, zonaId) => {
    const r = buscarZona(lat, lng, zonasReales);
    expect(r.estado).toBe("sin_cobertura");
    if (r.estado === "sin_cobertura") {
      expect(r.zonaId).toBe(zonaId);
      expect(r.porTolerancia).toBe(false);
    }
  });

  it("un punto lejos de toda zona queda fuera_de_zonas", () => {
    expect(buscarZona(4.35, -73.4, zonasReales)).toEqual({
      estado: "fuera_de_zonas",
    });
  });

  // Municipios vecinos: caen dentro de la caja de Villavicencio pero en ninguna zona.
  it.each([
    ["Acacías", 3.987, -73.764],
    ["Restrepo", 4.259, -73.565],
  ])("%s no es domicilio", (_nombre, lat, lng) => {
    expect(esCoordenadaValida(lat, lng)).toBe(true);
    expect(buscarZona(lat, lng, zonasReales)).toEqual({ estado: "fuera_de_zonas" });
  });
});

// Dos cuadrados pequeños cerca del centro de la ciudad. A 4,15° de latitud,
// 0,00027° ≈ 30 m (en latitud y en longitud) y 0,0009° ≈ 100 m.
const LAT = 4.151;
const GRADOS_30_M = 0.00027;
const GRADOS_100_M = 0.0009;

function cuadrado(
  id: string,
  tarifa: number | null,
  lngMin: number,
  lngMax: number,
) {
  const [latMin, latMax] = [4.15, 4.152];
  return {
    type: "Feature",
    properties: {
      id,
      nombre: `Zona ${id}`,
      tipo: tarifa === null ? "sin_cobertura" : "tarifa",
      tarifa,
    },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [lngMin, latMin],
          [lngMax, latMin],
          [lngMax, latMax],
          [lngMin, latMax],
          [lngMin, latMin],
        ],
      ],
    },
  };
}

const coleccion = (...features: unknown[]) => ({
  type: "FeatureCollection",
  features,
});

describe("tolerancia con polígonos sintéticos", () => {
  const A = cuadrado("a", 8000, -73.64, -73.638); // con tarifa
  const lngBordeEste = -73.638;

  it("la tolerancia es de 60 m", () => {
    expect(TOLERANCIA_METROS).toBe(60);
  });

  it("a ~30 m fuera de una zona con tarifa → con_tarifa por tolerancia", () => {
    const zonas = validarZonas(coleccion(A));
    const r = buscarZona(LAT, lngBordeEste + GRADOS_30_M, zonas);
    expect(r).toEqual({
      estado: "con_tarifa",
      zonaId: "a",
      tarifa: 8000,
      porTolerancia: true,
    });
  });

  it("a ~100 m → fuera_de_zonas", () => {
    const zonas = validarZonas(coleccion(A));
    expect(buscarZona(LAT, lngBordeEste + GRADOS_100_M, zonas)).toEqual({
      estado: "fuera_de_zonas",
    });
  });

  it("a 30 m de una zona con tarifa y de una sin cobertura → sin_cobertura", () => {
    // B empieza 60 m al este del borde de A: el punto del medio queda a 30 m de ambas.
    const B = cuadrado("b", null, lngBordeEste + 2 * GRADOS_30_M, -73.6355);
    const zonas = validarZonas(coleccion(A, B));
    const r = buscarZona(LAT, lngBordeEste + GRADOS_30_M, zonas);
    expect(r).toEqual({
      estado: "sin_cobertura",
      zonaId: "b",
      porTolerancia: true,
    });
  });

  it("dentro de dos zonas con tarifa gana la mayor", () => {
    const grande = cuadrado("g", 15000, -73.641, -73.637);
    const zonas = validarZonas(coleccion(A, grande));
    const r = buscarZona(LAT, -73.639, zonas);
    expect(r).toMatchObject({ estado: "con_tarifa", zonaId: "g", tarifa: 15000 });
  });

  it("dentro de una zona con tarifa y una sin cobertura → sin_cobertura", () => {
    const sin = cuadrado("s", null, -73.641, -73.637);
    const zonas = validarZonas(coleccion(A, sin));
    expect(buscarZona(LAT, -73.639, zonas)).toMatchObject({
      estado: "sin_cobertura",
      zonaId: "s",
      porTolerancia: false,
    });
  });
});

describe("validarZonas", () => {
  const valida = cuadrado("a", 8000, -73.64, -73.638);

  it("acepta zonas válidas", () => {
    expect(validarZonas(coleccion(valida))).toHaveLength(1);
  });

  it("rechaza un id duplicado", () => {
    expect(() =>
      validarZonas(coleccion(valida, cuadrado("a", 9000, -73.6, -73.59))),
    ).toThrow(/repetido/);
  });

  it('rechaza una tarifa null en una zona "tarifa"', () => {
    const mala = cuadrado("m", 8000, -73.6, -73.59);
    (mala.properties as { tarifa: number | null }).tarifa = null;
    expect(() => validarZonas(coleccion(mala))).toThrow(/tarifa/);
  });

  it.each([0, -5, 8000.5, "8000"])("rechaza la tarifa %j", (tarifa) => {
    const mala = cuadrado("m", 8000, -73.6, -73.59);
    (mala.properties as { tarifa: unknown }).tarifa = tarifa;
    expect(() => validarZonas(coleccion(mala))).toThrow();
  });

  it('rechaza una tarifa en una zona "sin_cobertura"', () => {
    const mala = cuadrado("m", null, -73.6, -73.59);
    (mala.properties as { tarifa: unknown }).tarifa = 5000;
    expect(() => validarZonas(coleccion(mala))).toThrow(/null/);
  });

  it("rechaza un tipo desconocido", () => {
    const mala = cuadrado("m", 8000, -73.6, -73.59);
    (mala.properties as { tipo: string }).tipo = "otra";
    expect(() => validarZonas(coleccion(mala))).toThrow(/tipo/);
  });

  it("rechaza una geometría que no es Polygon", () => {
    const mala = cuadrado("m", 8000, -73.6, -73.59);
    (mala.geometry as { type: string }).type = "Point";
    expect(() => validarZonas(coleccion(mala))).toThrow(/Polygon/);
  });

  it("rechaza un anillo sin cerrar", () => {
    const mala = cuadrado("m", 8000, -73.6, -73.59);
    mala.geometry.coordinates[0].pop();
    mala.geometry.coordinates[0].push([-73.5, 4.2]);
    expect(() => validarZonas(coleccion(mala))).toThrow(/cerrado/);
  });

  it("rechaza algo que no es un FeatureCollection o está vacío", () => {
    expect(() => validarZonas(null)).toThrow();
    expect(() => validarZonas({ type: "Feature" })).toThrow();
    expect(() => validarZonas(coleccion())).toThrow(/ninguna/);
  });
});

describe("esCoordenadaValida", () => {
  it("acepta puntos dentro de la caja", () => {
    expect(esCoordenadaValida(4.15284, -73.629379)).toBe(true);
    expect(esCoordenadaValida(3.9, -73.9)).toBe(true);
    expect(esCoordenadaValida(4.4, -73.3)).toBe(true);
  });

  it("rechaza NaN, infinitos y valores que no son números", () => {
    expect(esCoordenadaValida(Number.NaN, -73.6)).toBe(false);
    expect(esCoordenadaValida(4.15, Number.NaN)).toBe(false);
    expect(esCoordenadaValida(Number.POSITIVE_INFINITY, -73.6)).toBe(false);
    expect(esCoordenadaValida("4.15", -73.6)).toBe(false);
    expect(esCoordenadaValida(4.15, "-73.6")).toBe(false);
    expect(esCoordenadaValida(null, undefined)).toBe(false);
  });

  it("rechaza puntos fuera de la caja", () => {
    expect(esCoordenadaValida(3.89, -73.6)).toBe(false);
    expect(esCoordenadaValida(4.41, -73.6)).toBe(false);
    expect(esCoordenadaValida(4.15, -73.91)).toBe(false);
    expect(esCoordenadaValida(4.15, -73.29)).toBe(false);
    // Latitud y longitud intercambiadas.
    expect(esCoordenadaValida(-73.6, 4.15)).toBe(false);
  });
});
