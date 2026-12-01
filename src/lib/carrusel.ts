// Lógica pura del carrusel de banners: índices con vuelta al principio/final.

export function indiceSiguiente(actual: number, total: number): number {
  if (total <= 0) return 0;
  return (actual + 1) % total;
}

export function indiceAnterior(actual: number, total: number): number {
  if (total <= 0) return 0;
  return (actual - 1 + total) % total;
}
