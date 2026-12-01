// Descarga completa de las referencias de Ribisoft, de a 100 por página.
// Este archivo también lo ejecuta Node directamente: sin alias @/ ni Next.js.

import type { ClienteRibi } from "./cliente.ts";
import { ErrorRibi } from "./envoltura.ts";

export type Referencia = {
  idReferencia: string;
  referencia: string;
  /** Porcentaje de IVA, por ejemplo 19. */
  iva: number | null;
  precioVenta1: number | null;
  precioVenta2: number | null;
  precioVenta3: number | null;
  precioVenta4: number | null;
  precioVenta5: number | null;
  /** true = activa en Ribisoft. */
  estado: boolean;
};

const TAMANO_PAGINA = 100;
const MAX_PAGINAS = 100;
// Esperas antes de cada reintento de una página (hasta 3 reintentos).
const ESPERAS_MS = [2_000, 4_000, 8_000];

function numeroOnull(valor: unknown): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

function convertir(item: unknown): Referencia {
  if (
    typeof item !== "object" ||
    item === null ||
    typeof (item as { idReferencia?: unknown }).idReferencia !== "string"
  ) {
    throw new ErrorRibi(
      "RESPUESTA_INVALIDA",
      "Una referencia de Ribisoft no trae idReferencia.",
    );
  }
  const r = item as Record<string, unknown>;
  return {
    idReferencia: r.idReferencia as string,
    referencia: typeof r.referencia === "string" ? r.referencia : "",
    iva: numeroOnull(r.iva),
    precioVenta1: numeroOnull(r.precioVenta1),
    precioVenta2: numeroOnull(r.precioVenta2),
    precioVenta3: numeroOnull(r.precioVenta3),
    precioVenta4: numeroOnull(r.precioVenta4),
    precioVenta5: numeroOnull(r.precioVenta5),
    // Si el campo no viene, no se la marca como inactiva.
    estado: typeof r.estado === "boolean" ? r.estado : true,
  };
}

async function pedirPagina(
  cliente: ClienteRibi,
  pagina: number,
  esperar: (ms: number) => Promise<void>,
): Promise<Referencia[]> {
  for (let intento = 0; ; intento++) {
    try {
      const datos = await cliente.get("/api/Referencias", {
        pagina,
        tamanoPagina: TAMANO_PAGINA,
      });
      if (!Array.isArray(datos)) {
        throw new ErrorRibi(
          "RESPUESTA_INVALIDA",
          "Ribisoft no devolvió un arreglo de referencias.",
        );
      }
      return datos.map(convertir);
    } catch (error) {
      if (intento >= ESPERAS_MS.length) {
        const motivo = error instanceof Error ? error.message : String(error);
        throw new Error(
          `No se pudo descargar la página ${pagina} de referencias tras ${ESPERAS_MS.length} reintentos: ${motivo}`,
          { cause: error },
        );
      }
      await esperar(ESPERAS_MS[intento]);
    }
  }
}

/**
 * Pide páginas de 100 desde pagina=1 hasta recibir un arreglo vacío.
 * Todo o nada: si una página falla tras los reintentos, lanza error.
 */
export async function obtenerTodasLasReferencias(
  cliente: ClienteRibi,
  opciones: { esperar?: (ms: number) => Promise<void> } = {},
): Promise<{ referencias: Referencia[]; paginas: number }> {
  const esperar =
    opciones.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const referencias: Referencia[] = [];
  const vistos = new Set<string>();
  let paginas = 0;

  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
    const filas = await pedirPagina(cliente, pagina, esperar);
    if (filas.length === 0) return { referencias, paginas };

    // Si la API ignora "pagina" y repite filas, el ciclo nunca terminaría.
    for (const fila of filas) {
      if (vistos.has(fila.idReferencia)) {
        throw new Error("La paginación de Ribi no avanza.");
      }
    }
    for (const fila of filas) vistos.add(fila.idReferencia);
    referencias.push(...filas);
    paginas++;
  }
  throw new Error(
    `Se alcanzó el tope de ${MAX_PAGINAS} páginas sin recibir una página vacía.`,
  );
}
