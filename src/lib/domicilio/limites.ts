// Rectángulo que rodea Villavicencio. Lo usan el servidor (para rechazar puntos)
// y el navegador (sugerencias y mapa). Va aparte para que el navegador no cargue
// las librerías de zonas.

export const LIMITES_VILLAVICENCIO = {
  south: 3.9,
  north: 4.4,
  west: -73.9,
  east: -73.3,
} as const;

export function dentroDeVillavicencio(lat: number, lng: number): boolean {
  const { south, north, west, east } = LIMITES_VILLAVICENCIO;
  return lat >= south && lat <= north && lng >= west && lng <= east;
}
