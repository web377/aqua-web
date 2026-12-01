// Lógica pura del carrito. El navegador solo guarda { codigo, cantidad }:
// los precios, nombres y totales los calcula siempre el servidor.

export type LineaCarrito = { codigo: string; cantidad: number };

export const MAX_CANTIDAD = 99;
export const MAX_LINEAS = 50;
const MAX_LARGO_CODIGO = 40;

/** Sin espacios y en mayúsculas, para que "ac 003" y "AC003" sean el mismo código. */
export function normalizarCodigo(codigo: string): string {
  return codigo.replace(/\s+/g, "").toUpperCase();
}

function topar(cantidad: number): number {
  return Math.min(cantidad, MAX_CANTIDAD);
}

/**
 * Suma la cantidad si el código ya está; si no, agrega una línea. Si la
 * cantidad no es un entero mayor que 0, el código está vacío o el carrito ya
 * tiene MAX_LINEAS, no cambia nada.
 */
export function agregar(
  lineas: LineaCarrito[],
  codigo: string,
  cantidad: number,
): LineaCarrito[] {
  const normalizado = normalizarCodigo(codigo);
  if (
    normalizado === "" ||
    normalizado.length > MAX_LARGO_CODIGO ||
    !Number.isInteger(cantidad) ||
    cantidad < 1
  ) {
    return lineas;
  }
  if (lineas.some((l) => l.codigo === normalizado)) {
    return lineas.map((l) =>
      l.codigo === normalizado
        ? { codigo: l.codigo, cantidad: topar(l.cantidad + cantidad) }
        : l,
    );
  }
  if (lineas.length >= MAX_LINEAS) return lineas;
  return [...lineas, { codigo: normalizado, cantidad: topar(cantidad) }];
}

/** Fija la cantidad (1 a MAX_CANTIDAD). Con 0 o menos, quita la línea. */
export function cambiarCantidad(
  lineas: LineaCarrito[],
  codigo: string,
  cantidad: number,
): LineaCarrito[] {
  if (!Number.isFinite(cantidad)) return lineas;
  const normalizado = normalizarCodigo(codigo);
  const entera = Math.trunc(cantidad);
  if (entera <= 0) return quitar(lineas, normalizado);
  return lineas.map((l) =>
    l.codigo === normalizado
      ? { codigo: l.codigo, cantidad: topar(entera) }
      : l,
  );
}

export function quitar(lineas: LineaCarrito[], codigo: string): LineaCarrito[] {
  const normalizado = normalizarCodigo(codigo);
  return lineas.filter((l) => l.codigo !== normalizado);
}

export function totalUnidades(lineas: LineaCarrito[]): number {
  return lineas.reduce((suma, l) => suma + l.cantidad, 0);
}

/**
 * Convierte cualquier cosa (localStorage editado a mano, cuerpo de una
 * petición) en un carrito válido: descarta lo que no tenga la forma correcta,
 * normaliza los códigos, une duplicados y respeta los topes.
 */
export function sanear(valor: unknown): LineaCarrito[] {
  if (!Array.isArray(valor)) return [];
  const porCodigo = new Map<string, number>();
  for (const item of valor) {
    if (typeof item !== "object" || item === null) continue;
    const { codigo, cantidad } = item as Record<string, unknown>;
    if (typeof codigo !== "string") continue;
    if (typeof cantidad !== "number" || !Number.isInteger(cantidad) || cantidad < 1) {
      continue;
    }
    const normalizado = normalizarCodigo(codigo);
    if (normalizado === "" || normalizado.length > MAX_LARGO_CODIGO) continue;
    const actual = porCodigo.get(normalizado);
    if (actual === undefined && porCodigo.size >= MAX_LINEAS) continue;
    porCodigo.set(normalizado, topar((actual ?? 0) + cantidad));
  }
  return [...porCodigo].map(([codigo, cantidad]) => ({ codigo, cantidad }));
}
