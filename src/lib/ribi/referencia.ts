// Consulta de una sola referencia para agregarla a la web: existencia y estado
// en GET /api/Referencias/{codigo}, precio en GET /api/ListasPrecios/{codigo}.

import type { ClienteRibi } from "./cliente.ts";
import { ErrorRibi } from "./envoltura.ts";

const IVAS_VALIDOS = [0, 5, 19];

export type ReferenciaRibi = {
  codigo: string;
  nombre: string;
  precio: number;
  /** null si Ribi trae un IVA que no es 0, 5 ni 19. */
  iva: number | null;
};

export type MotivoRechazo = "NO_EXISTE" | "INACTIVA" | "SIN_PRECIO";

export type ConsultaReferencia =
  | { ok: true; referencia: ReferenciaRibi }
  | { ok: false; motivo: MotivoRechazo };

// null si Ribi dice que no existe; cualquier otro fallo se propaga.
async function pedir(
  cliente: Pick<ClienteRibi, "get">,
  ruta: string,
): Promise<Record<string, unknown> | null> {
  try {
    const datos = await cliente.get(ruta);
    if (datos === null || datos === undefined) return null;
    if (typeof datos !== "object" || Array.isArray(datos)) {
      throw new ErrorRibi("RESPUESTA_INVALIDA", "Ribisoft no devolvió la referencia.");
    }
    return datos as Record<string, unknown>;
  } catch (error) {
    if (error instanceof ErrorRibi && (error.status === 404 || error.code === "NOT_FOUND")) {
      return null;
    }
    throw error;
  }
}

export async function consultarReferenciaRibi(
  cliente: Pick<ClienteRibi, "get">,
  codigo: string,
  lista: number,
): Promise<ConsultaReferencia> {
  const segmento = encodeURIComponent(codigo);
  const detalle = await pedir(cliente, `/api/Referencias/${segmento}`);
  if (!detalle) return { ok: false, motivo: "NO_EXISTE" };
  if (detalle.estado === false) return { ok: false, motivo: "INACTIVA" };

  const precios = await pedir(cliente, `/api/ListasPrecios/${segmento}`);
  const precio = precios?.[`precioVenta${lista}`];
  // La web solo vende precios enteros mayores que 0.
  if (typeof precio !== "number" || !Number.isInteger(precio) || precio <= 0) {
    return { ok: false, motivo: "SIN_PRECIO" };
  }

  const texto = (valor: unknown) => (typeof valor === "string" ? valor.trim() : "");
  const propio = texto(detalle.idReferencia) || codigo;
  return {
    ok: true,
    referencia: {
      codigo: propio,
      nombre: texto(detalle.referencia) || propio,
      precio,
      iva:
        typeof detalle.iva === "number" && IVAS_VALIDOS.includes(detalle.iva) ? detalle.iva : null,
    },
  };
}
