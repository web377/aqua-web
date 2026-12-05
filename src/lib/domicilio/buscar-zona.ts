// Lógica pura de zonas de domicilio (sin "server-only" para poder probarla).
// Los polígonos vienen de data/zonas-domicilio.json, dibujado por la clienta.
// Coordenadas GeoJSON: siempre [lng, lat].

import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import { point } from "@turf/helpers";
import { pointToPolygonDistance } from "@turf/point-to-polygon-distance";
import { dentroDeVillavicencio } from "./limites";

/** Distancia máxima a un polígono para tratar un punto como si estuviera dentro. */
export const TOLERANCIA_METROS = 60;

export type ResultadoZona =
  | {
      estado: "con_tarifa";
      zonaId: string;
      tarifa: number;
      porTolerancia: boolean;
    }
  | { estado: "sin_cobertura"; zonaId: string; porTolerancia: boolean }
  | { estado: "fuera_de_zonas" };

type GeometriaPoligono = { type: "Polygon"; coordinates: number[][][] };

export type ZonaValidada = {
  id: string;
  nombre: string;
  /** null = sin cobertura. */
  tarifa: number | null;
  geometria: GeometriaPoligono;
};

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function validarAnillo(anillo: unknown, donde: string): number[][] {
  if (!Array.isArray(anillo) || anillo.length < 4) {
    throw new Error(`${donde}: un anillo necesita al menos 4 posiciones.`);
  }
  const posiciones = anillo.map((posicion, i) => {
    if (
      !Array.isArray(posicion) ||
      posicion.length < 2 ||
      typeof posicion[0] !== "number" ||
      typeof posicion[1] !== "number" ||
      !Number.isFinite(posicion[0]) ||
      !Number.isFinite(posicion[1]) ||
      Math.abs(posicion[0]) > 180 ||
      Math.abs(posicion[1]) > 90
    ) {
      throw new Error(`${donde}: la posición ${i} no es un [lng, lat] válido.`);
    }
    return [posicion[0], posicion[1]];
  });
  const primera = posiciones[0];
  const ultima = posiciones[posiciones.length - 1];
  if (primera[0] !== ultima[0] || primera[1] !== ultima[1]) {
    throw new Error(`${donde}: el anillo no está cerrado.`);
  }
  return posiciones;
}

/**
 * Valida el FeatureCollection de zonas y lo convierte a un formato interno.
 * Falla con un error claro si algo no cumple: es mejor no arrancar que cotizar
 * un domicilio con una zona mal dibujada.
 */
export function validarZonas(datos: unknown): ZonaValidada[] {
  if (
    !esObjeto(datos) ||
    datos.type !== "FeatureCollection" ||
    !Array.isArray(datos.features)
  ) {
    throw new Error("Zonas de domicilio: debe ser un FeatureCollection.");
  }
  if (datos.features.length === 0) {
    throw new Error("Zonas de domicilio: no hay ninguna zona.");
  }

  const ids = new Set<string>();
  return datos.features.map((feature: unknown, indice: number) => {
    const donde = `Zonas de domicilio, feature ${indice}`;
    if (!esObjeto(feature) || !esObjeto(feature.properties)) {
      throw new Error(`${donde}: falta properties.`);
    }
    const { id, nombre, tipo, tarifa } = feature.properties;
    if (typeof id !== "string" || id.trim() === "") {
      throw new Error(`${donde}: id inválido.`);
    }
    const dondeZona = `Zonas de domicilio, zona "${id}"`;
    if (ids.has(id)) {
      throw new Error(`${dondeZona}: el id está repetido.`);
    }
    ids.add(id);
    if (typeof nombre !== "string" || nombre.trim() === "") {
      throw new Error(`${dondeZona}: nombre inválido.`);
    }
    if (tipo !== "tarifa" && tipo !== "sin_cobertura") {
      throw new Error(`${dondeZona}: el tipo debe ser "tarifa" o "sin_cobertura".`);
    }
    if (tipo === "tarifa") {
      if (typeof tarifa !== "number" || !Number.isInteger(tarifa) || tarifa <= 0) {
        throw new Error(`${dondeZona}: una zona "tarifa" necesita una tarifa entera mayor que 0.`);
      }
    } else if (tarifa !== null) {
      throw new Error(`${dondeZona}: una zona "sin_cobertura" debe tener tarifa null.`);
    }

    const geometria = feature.geometry;
    if (
      !esObjeto(geometria) ||
      geometria.type !== "Polygon" ||
      !Array.isArray(geometria.coordinates) ||
      geometria.coordinates.length === 0
    ) {
      throw new Error(`${dondeZona}: la geometría debe ser un Polygon.`);
    }
    return {
      id,
      nombre,
      tarifa: tipo === "tarifa" ? (tarifa as number) : null,
      geometria: {
        type: "Polygon",
        coordinates: geometria.coordinates.map((anillo: unknown) =>
          validarAnillo(anillo, dondeZona),
        ),
      },
    };
  });
}

// Entre varias zonas: si alguna es "sin_cobertura", gana (no se puede arriesgar
// una promesa de entrega); si todas tienen tarifa, gana la más alta.
function resolver(zonas: ZonaValidada[], porTolerancia: boolean): ResultadoZona {
  const sinCobertura = zonas.find((z) => z.tarifa === null);
  if (sinCobertura) {
    return { estado: "sin_cobertura", zonaId: sinCobertura.id, porTolerancia };
  }
  const mayor = zonas.reduce((a, b) =>
    (b.tarifa as number) > (a.tarifa as number) ? b : a,
  );
  return {
    estado: "con_tarifa",
    zonaId: mayor.id,
    tarifa: mayor.tarifa as number,
    porTolerancia,
  };
}

/**
 * Busca la zona de un punto:
 * 1. Dentro de una o más zonas: sin_cobertura si alguna lo es; si no, la tarifa más alta.
 * 2. Si no cae en ninguna, se usan las zonas a TOLERANCIA_METROS o menos (huecos
 *    de dibujo en los bordes) con las mismas reglas, marcadas con porTolerancia.
 * 3. Si tampoco hay ninguna cerca: fuera_de_zonas.
 */
export function buscarZona(
  lat: number,
  lng: number,
  zonas: ZonaValidada[],
): ResultadoZona {
  const punto = point([lng, lat]); // GeoJSON usa [lng, lat]

  const dentro = zonas.filter((z) => booleanPointInPolygon(punto, z.geometria));
  if (dentro.length > 0) return resolver(dentro, false);

  const cercanas = zonas.filter(
    (z) =>
      // Fuera del polígono la distancia es positiva.
      pointToPolygonDistance(punto, z.geometria, {
        units: "meters",
        method: "geodesic",
      }) <= TOLERANCIA_METROS,
  );
  if (cercanas.length > 0) return resolver(cercanas, true);

  return { estado: "fuera_de_zonas" };
}

/** Caja que rodea Villavicencio; sirve para rechazar basura antes de calcular. */
export function esCoordenadaValida(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    dentroDeVillavicencio(lat, lng)
  );
}
