// Carga de Google Maps en el navegador y los tipos de lo poco que se usa (así no
// se agrega @types/google.maps).

import { instalarCargadorGoogle } from "./cargador-google";

export type Punto = { lat: number; lng: number };

type Escucha = { remove(): void };

type Coordenadas = { lat(): number; lng(): number };

export type Mapa = {
  panTo(punto: Punto): void;
  setZoom(zoom: number): void;
  addListener(
    evento: "click",
    alOcurrir: (e: { latLng?: Coordenadas | null }) => void,
  ): Escucha;
};

export type Marcador = {
  setMap(mapa: Mapa | null): void;
  setPosition(punto: Punto): void;
  getPosition(): { lat(): number; lng(): number } | null | undefined;
  addListener(evento: "dragend", alOcurrir: () => void): Escucha;
};

type LugarPredicho = {
  placeId: string;
  text: { toString(): string };
  toPlace(): {
    fetchFields(opciones: { fields: string[] }): Promise<unknown>;
    location?: { lat(): number; lng(): number } | null;
  };
};

export type Prediccion = LugarPredicho;

export type Librerias = {
  Map: new (contenedor: HTMLElement, opciones: object) => Mapa;
  // Marker clásico: el avanzado exige un Map ID, que el proyecto no tiene.
  Marker: new (opciones: object) => Marcador;
  AutocompleteSessionToken: new () => object;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions(
      solicitud: object,
    ): Promise<{ suggestions: { placePrediction: LugarPredicho | null }[] }>;
  };
};

type VentanaConGoogle = Window & {
  google?: { maps?: { importLibrary?: (nombre: string) => Promise<unknown> } };
};

let promesa: Promise<Librerias> | null = null;

export function cargarGoogleMaps(): Promise<Librerias> {
  const llave = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
  if (!llave) return Promise.reject(new Error("sin_llave"));

  promesa ??= (async () => {
    const ventana = window as VentanaConGoogle;
    if (!ventana.google?.maps?.importLibrary) {
      instalarCargadorGoogle({ key: llave, v: "weekly", language: "es", region: "CO" });
    }
    const importar = (window as VentanaConGoogle).google!.maps!.importLibrary!;
    const [mapas, marcadores, lugares] = await Promise.all([
      importar("maps"),
      importar("marker"),
      importar("places"),
    ]);
    return { ...(mapas as object), ...(marcadores as object), ...(lugares as object) } as Librerias;
  })();
  // Tras un fallo se puede volver a intentar.
  promesa.catch(() => {
    promesa = null;
  });
  return promesa;
}
