// Meta descriptions dentro del largo que recomiendan Bing y Google. Bing marca
// como error una descripción fuera de rango; por encima de ~160 caracteres los
// buscadores la cortan donde quieran.

/** Largo máximo que se deja, con margen bajo los 160 de referencia. */
export const MAXIMO_DESCRIPCION = 155;

/**
 * Arma "base: extra1, extra2, …." agregando extras solo mientras quepan.
 * Si ni la base cabe, la recorta con `acotar`.
 */
export function descripcionConEjemplos(
  base: string,
  extras: string[],
  maximo = MAXIMO_DESCRIPCION,
): string {
  let texto = `${base}.`;
  const usados: string[] = [];
  for (const extra of extras) {
    const candidato = `${base}: ${[...usados, extra].join(", ")}.`;
    if (candidato.length > maximo) break;
    usados.push(extra);
    texto = candidato;
  }
  return acotar(texto, maximo);
}

/** Recorta en el último espacio antes del máximo y cierra con "…". */
export function acotar(texto: string, maximo = MAXIMO_DESCRIPCION): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  if (limpio.length <= maximo) return limpio;
  const corte = limpio.slice(0, maximo - 1);
  const espacio = corte.lastIndexOf(" ");
  return `${(espacio > 0 ? corte.slice(0, espacio) : corte).replace(/[,.;:]$/, "")}…`;
}
