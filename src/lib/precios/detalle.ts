// Filas que muestra "Precios Ribi": cada variante con su precio actual, el nuevo
// y la variación. Sin base de datos ni React, para poder probarlo.

import { coincideBusqueda } from "../catalogo/filtrar.ts";
import type { Ficha } from "./registro.ts";
import type { Calculo } from "./sincronizacion.ts";

export type FilaPrecio = {
  codigo: string;
  producto: string;
  /** Presentación y aroma. */
  detalle: string;
  anterior: number | null;
  nuevo: number | null;
  /** Fracción (0.25 = sube 25 %); null si falta alguno de los dos precios. */
  variacion: number | null;
};

export type FilaVariante = Pick<FilaPrecio, "codigo" | "producto" | "detalle">;

/** Producto, presentación y código de cada código, ordenados por producto. */
export function filasDeVariantes(
  codigos: string[],
  fichas: Map<string, Pick<Ficha, "producto" | "detalle">>,
): FilaVariante[] {
  return codigos
    .map((codigo) => ({
      codigo,
      producto: fichas.get(codigo)?.producto ?? codigo,
      detalle: fichas.get(codigo)?.detalle ?? "",
    }))
    .sort((a, b) => a.producto.localeCompare(b.producto, "es"));
}

export function variacionDe(anterior: number | null, nuevo: number | null): number | null {
  return anterior && nuevo !== null ? (nuevo - anterior) / anterior : null;
}

/** De mayor a menor variación, suba o baje; sin variación van al final. */
export function ordenarPorVariacion<T extends { variacion: number | null; producto: string }>(
  filas: T[],
): T[] {
  const magnitud = (f: T) => (f.variacion === null ? -1 : Math.abs(f.variacion));
  return [...filas].sort(
    (a, b) => magnitud(b) - magnitud(a) || a.producto.localeCompare(b.producto, "es"),
  );
}

/** Por nombre (producto, presentación o aroma) o código; sin tildes ni mayúsculas. */
export function filtrarFilas<T extends { codigo: string; producto: string; detalle: string }>(
  filas: T[],
  consulta: string,
): T[] {
  return filas.filter((f) =>
    coincideBusqueda(`${f.producto} ${f.detalle}`, [f.codigo], consulta),
  );
}

export function detalleDeSincronizacion(calculo: Calculo, fichas: Map<string, Ficha>) {
  const fila = (codigo: string, anterior: number | null, nuevo: number | null): FilaPrecio => {
    const ficha = fichas.get(codigo);
    return {
      codigo,
      producto: ficha?.producto ?? codigo,
      detalle: ficha?.detalle ?? "",
      anterior,
      nuevo,
      variacion: variacionDe(anterior, nuevo),
    };
  };
  const nuevos = new Map(
    [...calculo.cambios, ...calculo.retenidos].map((c) => [c.codigo_ribi, c.nuevo]),
  );
  const actual = (codigo: string) => fichas.get(codigo)?.precio ?? null;

  const cambian = (activa: boolean) =>
    filasDeVariantes(
      calculo.activas.filter((a) => a.activa === activa).map((a) => a.codigo_ribi),
      fichas,
    );

  return {
    desactivan: cambian(false),
    reactivan: cambian(true),
    desactivacionesRetenidas: filasDeVariantes(calculo.desactivacionesRetenidas, fichas),
    cambios: ordenarPorVariacion(
      calculo.cambios.map((c) => fila(c.codigo_ribi, c.anterior, c.nuevo)),
    ),
    retenidos: ordenarPorVariacion(
      calculo.retenidos.map((c) => fila(c.codigo_ribi, c.anterior, c.nuevo)),
    ),
    sinPrecio: ordenarPorVariacion(
      calculo.sinPrecio.map((codigo) => fila(codigo, actual(codigo), null)),
    ),
    // El precio puede cambiar aunque el IVA no sirva; si no cambia, queda igual.
    sinIva: ordenarPorVariacion(
      calculo.sinIva.map((codigo) =>
        fila(codigo, actual(codigo), nuevos.has(codigo) ? nuevos.get(codigo)! : actual(codigo)),
      ),
    ),
  };
}
