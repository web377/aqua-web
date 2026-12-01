import { esCoordenadaValida } from "@/lib/domicilio/buscar-zona";
import { cotizarZona } from "@/lib/domicilio/zonas";

// Nunca se cachea: depende del cuerpo enviado.
const SIN_CACHE = { "Cache-Control": "no-store" };

function coordenadasInvalidas() {
  return Response.json(
    { error: "coordenadas_invalidas" },
    { status: 400, headers: SIN_CACHE },
  );
}

// Recibe { lat, lng } y devuelve solo el estado y, si aplica, la tarifa. El id y
// el nombre de la zona son internos y no se envían. Las coordenadas son datos
// personales: no se registran en logs.
export async function POST(request: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return coordenadasInvalidas();
  }

  const { lat, lng } =
    typeof cuerpo === "object" && cuerpo !== null
      ? (cuerpo as { lat?: unknown; lng?: unknown })
      : { lat: undefined, lng: undefined };
  if (!esCoordenadaValida(lat, lng)) return coordenadasInvalidas();

  const resultado = cotizarZona(lat as number, lng as number);
  return Response.json(
    resultado.estado === "con_tarifa"
      ? { estado: resultado.estado, tarifa: resultado.tarifa }
      : { estado: resultado.estado },
    { headers: SIN_CACHE },
  );
}
