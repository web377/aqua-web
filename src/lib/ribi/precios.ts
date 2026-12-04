// Descargas de la sincronización: precios de GET /api/ListasPrecios (solo
// referencias activas) e IVA y estado de GET /api/Referencias (todas).

import type { ClienteRibi } from "./cliente.ts";
import { ErrorRibi } from "./envoltura.ts";

export type PrecioRibi = { codigo: string; precio: number | null };

export type IvaRibi = { codigo: string; iva: number | null; activa: boolean };

const TAMANO_PAGINA = 100;
const MAX_PAGINAS_PRECIOS = 50;
// Referencias incluye las inactivas: se le da más margen.
const MAX_PAGINAS_REFERENCIAS = 100;

/**
 * Pide páginas de 100 hasta que una traiga menos y toma un número de cada fila.
 * Todo o nada: cualquier fallo, o llegar al tope sin terminar, lanza error y no
 * se devuelve nada.
 */
async function descargar(
  cliente: Pick<ClienteRibi, "get">,
  ruta: string,
  columna: string,
  maximoPaginas: number,
): Promise<{ codigo: string; valor: number | null; estado: unknown }[]> {
  const todo: { codigo: string; valor: number | null; estado: unknown }[] = [];
  for (let pagina = 1; pagina <= maximoPaginas; pagina++) {
    const filas = await cliente.get(ruta, { pagina, tamanoPagina: TAMANO_PAGINA });
    if (!Array.isArray(filas)) {
      throw new ErrorRibi("RESPUESTA_INVALIDA", "Ribisoft no devolvió una lista.");
    }
    for (const fila of filas as Record<string, unknown>[]) {
      const codigo = fila?.idReferencia;
      const valor = fila?.[columna];
      if (typeof codigo !== "string" || (valor != null && typeof valor !== "number")) {
        throw new ErrorRibi("RESPUESTA_INVALIDA", "Una fila no tiene el formato esperado.");
      }
      todo.push({ codigo, valor: valor ?? null, estado: fila.estado });
    }
    if (filas.length < TAMANO_PAGINA) return todo;
  }
  throw new ErrorRibi("DEMASIADAS_PAGINAS", `${ruta} no terminó en ${maximoPaginas} páginas.`);
}

export async function descargarPrecios(
  cliente: Pick<ClienteRibi, "get">,
  lista: number,
): Promise<PrecioRibi[]> {
  const filas = await descargar(
    cliente,
    "/api/ListasPrecios",
    `precioVenta${lista}`,
    MAX_PAGINAS_PRECIOS,
  );
  return filas.map(({ codigo, valor }) => ({ codigo, precio: valor }));
}

export async function descargarIvas(cliente: Pick<ClienteRibi, "get">): Promise<IvaRibi[]> {
  const filas = await descargar(cliente, "/api/Referencias", "iva", MAX_PAGINAS_REFERENCIAS);
  // Solo un estado false explícito inactiva: un campo ausente no oculta nada.
  return filas.map(({ codigo, valor, estado }) => ({
    codigo,
    iva: valor,
    activa: estado !== false,
  }));
}
