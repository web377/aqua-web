// Reglas puras de la sincronización de precios con Ribi: qué se cambia, qué se
// retiene y qué solo se reporta. Sin base de datos ni red.

import type { IvaRibi, PrecioRibi } from "../ribi/precios.ts";

export type VarianteWeb = {
  codigo_ribi: string;
  precio_cop: number | null;
  iva_porcentaje: number | null;
  /** Sin la migración 0015 no viene: cuenta como activa. */
  ribi_activa?: boolean;
};

export type CambioPrecio = {
  codigo_ribi: string;
  anterior: number | null;
  nuevo: number | null;
};

export type Calculo = {
  cambios: CambioPrecio[];
  /** Cambios de más del 50 %: no se aplican hasta que alguien los apruebe. */
  retenidos: { codigo_ribi: string; anterior: number; nuevo: number }[];
  sinCambio: string[];
  /** En Ribi sin precio o en 0: quedan (o pasan a quedar) sin precio. */
  sinPrecio: string[];
  /** Códigos de la web que Ribi no devolvió: solo se reportan. */
  faltantes: string[];
  /** Precio negativo o con decimales: no se toca el precio de la variante. */
  invalidos: string[];
  /** IVA que cambia. No depende del precio: se aplica aunque este se retenga. */
  ivas: { codigo_ribi: string; anterior: number | null; nuevo: number }[];
  /** IVA no utilizable en Ribi: se conserva el que haya en la web. */
  sinIva: string[];
  /** Variantes que pasan a inactivas (o vuelven) según Ribi. */
  activas: { codigo_ribi: string; activa: boolean }[];
  /** Freno: desactivaciones que no se aplican porque son demasiadas. */
  desactivacionesRetenidas: string[];
};

const UMBRAL = 0.5;
// Apagar más de esta parte del catálogo de golpe suele ser una falla de Ribi.
const MAXIMO_DESACTIVADAS = 0.1;
// Las tarifas que se aceptan de Ribi; cualquier otro valor es un error de captura.
const IVAS_VALIDOS = [0, 5, 19];

const normalizar = (codigo: string) => codigo.replace(/\s+/g, "").toLowerCase();

// Si Ribi repitiera un código, vale la primera fila.
function indexar<T>(filas: T[], codigo: (f: T) => string, valor: (f: T) => number | null) {
  const mapa = new Map<string, number | null>();
  for (const fila of filas) {
    const clave = normalizar(codigo(fila));
    if (!mapa.has(clave)) mapa.set(clave, valor(fila));
  }
  return mapa;
}

export function calcularSincronizacion(
  variantes: VarianteWeb[],
  precios: PrecioRibi[],
  ivas: IvaRibi[],
): Calculo {
  const porCodigo = indexar(precios, (p) => p.codigo, (p) => p.precio);
  const ivaPorCodigo = indexar(ivas, (i) => i.codigo, (i) => i.iva);
  // Referencias trae también las inactivas: la que no venga ya no existe.
  const activasEnRibi = new Set(ivas.filter((i) => i.activa).map((i) => normalizar(i.codigo)));

  const calculo: Calculo = {
    cambios: [],
    retenidos: [],
    sinCambio: [],
    sinPrecio: [],
    faltantes: [],
    invalidos: [],
    ivas: [],
    sinIva: [],
    activas: [],
    desactivacionesRetenidas: [],
  };

  for (const variante of variantes) {
    const { codigo_ribi, precio_cop: anterior, iva_porcentaje, ribi_activa = true } = variante;
    const clave = normalizar(codigo_ribi);

    const activa = activasEnRibi.has(clave);
    if (activa !== ribi_activa) calculo.activas.push({ codigo_ribi, activa });

    const iva = ivaPorCodigo.get(clave);
    if (typeof iva !== "number" || !IVAS_VALIDOS.includes(iva)) {
      calculo.sinIva.push(codigo_ribi);
    } else {
      const ivaAnterior = iva_porcentaje === null ? null : Number(iva_porcentaje);
      if (iva !== ivaAnterior) {
        calculo.ivas.push({ codigo_ribi, anterior: ivaAnterior, nuevo: iva });
      }
    }

    if (!porCodigo.has(clave)) {
      calculo.faltantes.push(codigo_ribi);
      continue;
    }
    const nuevo = porCodigo.get(clave) || null;
    if (nuevo !== null && (!Number.isInteger(nuevo) || nuevo < 0)) {
      calculo.invalidos.push(codigo_ribi);
      continue;
    }
    if (nuevo === null) calculo.sinPrecio.push(codigo_ribi);

    if (nuevo !== null && anterior && Math.abs(nuevo - anterior) > anterior * UMBRAL) {
      calculo.retenidos.push({ codigo_ribi, anterior, nuevo });
    } else if (nuevo !== anterior) {
      calculo.cambios.push({ codigo_ribi, anterior, nuevo });
    } else {
      calculo.sinCambio.push(codigo_ribi);
    }
  }

  // Las reactivaciones, los precios y el IVA se aplican igual.
  const apagar = calculo.activas.filter((a) => !a.activa);
  if (apagar.length > variantes.length * MAXIMO_DESACTIVADAS) {
    calculo.desactivacionesRetenidas = apagar.map((a) => a.codigo_ribi);
    calculo.activas = calculo.activas.filter((a) => a.activa);
  }
  return calculo;
}

export type Modo = "simulacion" | "aplicacion";

/**
 * Todo o nada: primero se descarga completo; "aplicar" se llama una sola vez y
 * solo en modo aplicación.
 */
export async function correrSincronizacion(
  pasos: {
    descargar: () => Promise<PrecioRibi[]>;
    descargarIvas: () => Promise<IvaRibi[]>;
    leerVariantes: () => Promise<VarianteWeb[]>;
    aplicar: (calculo: Calculo) => Promise<void>;
  },
  modo: Modo,
): Promise<Calculo> {
  const precios = await pasos.descargar();
  const ivas = await pasos.descargarIvas();
  // Una lista vacía sería una falla de Ribi, no un catálogo sin precios.
  if (precios.length === 0 || ivas.length === 0) {
    throw Object.assign(new Error("Lista vacía."), { code: "LISTA_VACIA" });
  }
  const calculo = calcularSincronizacion(await pasos.leerVariantes(), precios, ivas);
  if (modo === "aplicacion") await pasos.aplicar(calculo);
  return calculo;
}

/** Datos que recibe la función SQL aplicar_precios. */
export function datosParaAplicar(calculo: Calculo, sincronizacionId: string, origen: string) {
  const precio = ({ codigo_ribi, nuevo }: { codigo_ribi: string; nuevo: number | null }) => ({
    codigo_ribi,
    precio: nuevo,
  });
  return {
    sincronizacion_id: sincronizacionId,
    origen,
    // Los confirmados dejan de estar retenidos, cambien o no.
    precios: calculo.cambios.map(precio),
    sin_cambio: calculo.sinCambio,
    retenidos: calculo.retenidos.map(precio),
    ivas: calculo.ivas.map(({ codigo_ribi, nuevo }) => ({ codigo_ribi, iva: nuevo })),
    sin_precio: calculo.sinPrecio.length,
    activas: calculo.activas,
  };
}
