import "server-only";
import datos from "../../../data/zonas-domicilio.json";
import { buscarZona, validarZonas } from "./buscar-zona";
import type { ResultadoZona } from "./buscar-zona";

// Se valida una sola vez al cargar el módulo: si el JSON está mal, falla al
// arrancar y no al cotizar. Los polígonos solo existen en el servidor.
const zonas = validarZonas(datos);

/** Nombre de la zona guardada en un pedido; el id si ya no está en el archivo. */
export function nombreDeZona(id: string): string {
  return zonas.find((z) => z.id === id)?.nombre ?? id;
}

export function cotizarZona(lat: number, lng: number): ResultadoZona {
  return buscarZona(lat, lng, zonas);
}
