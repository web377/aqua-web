// Cálculo puro de los cambios de precio e IVA entre Supabase y Ribisoft.
// Este archivo también lo ejecuta Node directamente: sin alias @/ ni Next.js.

import type { Referencia } from "../ribi/referencias.ts";

export type VariantePrecio = {
  codigo_ribi: string;
  precio_cop: number | null;
  iva_porcentaje: number | null;
};

export type CambioDePrecio = {
  codigo_ribi: string;
  precio_cop: number;
  iva_porcentaje: number;
};

export type CambioGrande = {
  codigo_ribi: string;
  anterior: number;
  nuevo: number;
};

export type ResultadoCambios = {
  /** Variantes cuyo precio o IVA cambia y se pueden escribir. */
  aplicar: CambioDePrecio[];
  sinCambio: number;
  /** Variantes sin referencia en Ribisoft. */
  noEncontradas: string[];
  /** Precio de la lista que no es un entero mayor que 0, o IVA no utilizable. */
  precioInvalido: string[];
  /** Cambios de más del 50 %: NO van en aplicar, requieren revisión. */
  cambioGrande: CambioGrande[];
  /** Referencia con estado = false: se actualiza igual, solo se reporta. */
  inactivasEnRibi: string[];
};

// Un salto mayor a este porcentaje suele ser un error de captura en Ribisoft.
const UMBRAL_CAMBIO_GRANDE = 0.5;

function normalizarCodigo(codigo: string): string {
  return codigo.replace(/\s+/g, "").toLowerCase();
}

export function calcularCambiosDePrecio(
  variantes: VariantePrecio[],
  referencias: Referencia[],
  lista: number,
): ResultadoCambios {
  if (!Number.isInteger(lista) || lista < 1 || lista > 5) {
    throw new Error("La lista de precios debe ser un entero de 1 a 5.");
  }
  const columna = `precioVenta${lista}` as
    | "precioVenta1"
    | "precioVenta2"
    | "precioVenta3"
    | "precioVenta4"
    | "precioVenta5";

  // Si Ribisoft repitiera un código, se queda con la primera referencia.
  const porCodigo = new Map<string, Referencia>();
  for (const referencia of referencias) {
    const clave = normalizarCodigo(referencia.idReferencia);
    if (!porCodigo.has(clave)) porCodigo.set(clave, referencia);
  }

  const resultado: ResultadoCambios = {
    aplicar: [],
    sinCambio: 0,
    noEncontradas: [],
    precioInvalido: [],
    cambioGrande: [],
    inactivasEnRibi: [],
  };

  for (const variante of variantes) {
    const referencia = porCodigo.get(normalizarCodigo(variante.codigo_ribi));
    if (!referencia) {
      resultado.noEncontradas.push(variante.codigo_ribi);
      continue;
    }
    if (referencia.estado === false) {
      resultado.inactivasEnRibi.push(variante.codigo_ribi);
    }

    const precio = referencia[columna];
    const iva = referencia.iva;
    if (
      typeof precio !== "number" ||
      !Number.isInteger(precio) ||
      precio <= 0 ||
      typeof iva !== "number" ||
      !Number.isFinite(iva) ||
      iva < 0 ||
      iva > 100
    ) {
      resultado.precioInvalido.push(variante.codigo_ribi);
      continue;
    }
    // La columna es numeric(5,2): se compara con dos decimales.
    const ivaNuevo = Math.round(iva * 100) / 100;

    const anterior = variante.precio_cop;
    if (
      anterior !== null &&
      Math.abs(precio - anterior) > anterior * UMBRAL_CAMBIO_GRANDE
    ) {
      resultado.cambioGrande.push({
        codigo_ribi: variante.codigo_ribi,
        anterior,
        nuevo: precio,
      });
      continue;
    }

    if (
      anterior === precio &&
      variante.iva_porcentaje !== null &&
      Number(variante.iva_porcentaje) === ivaNuevo
    ) {
      resultado.sinCambio++;
    } else {
      resultado.aplicar.push({
        codigo_ribi: variante.codigo_ribi,
        precio_cop: precio,
        iva_porcentaje: ivaNuevo,
      });
    }
  }
  return resultado;
}
