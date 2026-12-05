import "server-only";
// Geocoding API con la llave de servidor. La dirección es un dato personal: la
// API solo admite GET, así que viaja en la URL hacia Google, pero esa URL y los
// errores nunca se registran.

import { esCoordenadaValida } from "./buscar-zona";

// Si Google no encuentra la dirección puede responder con el centro de la ciudad:
// ese punto cotizaría un domicilio que no es el del comprador.
const TIPOS_DEMASIADO_GENERALES = [
  "country",
  "administrative_area_level_1",
  "administrative_area_level_2",
  "locality",
  "postal_code",
];

type Resultado = {
  types: string[];
  address_components: { long_name: string; types: string[] }[];
  geometry: { location: { lat: number; lng: number } };
};

function esDeVillavicencio(r: Resultado): boolean {
  return r.address_components.some(
    (c) =>
      c.long_name === "Villavicencio" &&
      (c.types.includes("locality") || c.types.includes("administrative_area_level_2")),
  );
}

/** null si no hay un punto utilizable en Villavicencio. Lanza si Google falla. */
export async function geocodificarEnVillavicencio(
  direccion: string,
): Promise<{ lat: number; lng: number } | null> {
  const llave = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!llave) throw new Error("sin_llave");

  const parametros = new URLSearchParams({
    address: direccion,
    components: "country:CO|locality:Villavicencio",
    region: "co",
    language: "es",
    key: llave,
  });
  const respuesta = await fetch(
    `https://maps.googleapis.com/maps/api/geocode/json?${parametros}`,
    { cache: "no-store", signal: AbortSignal.timeout(5000) },
  );
  if (!respuesta.ok) throw new Error(`http_${respuesta.status}`);

  const datos = (await respuesta.json()) as { status?: string; results?: Resultado[] };
  if (datos.status === "ZERO_RESULTS") return null;
  // Solo el estado (por ejemplo REQUEST_DENIED): nada de la consulta.
  if (datos.status !== "OK") throw new Error(String(datos.status));

  // "locality" en components solo orienta la búsqueda: hay que comprobarlo.
  const encontrado = datos.results?.find(
    (r) =>
      !r.types.some((t) => TIPOS_DEMASIADO_GENERALES.includes(t)) &&
      esDeVillavicencio(r) &&
      esCoordenadaValida(r.geometry.location.lat, r.geometry.location.lng),
  );
  if (!encontrado) return null;
  const { lat, lng } = encontrado.geometry.location;
  return { lat, lng };
}
