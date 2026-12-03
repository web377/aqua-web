import { cacheLife, cacheTag } from "next/cache";
import { construirIndice } from "@/lib/catalogo/indice";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";

// "use cache" no puede ir dentro del propio GET. Con la misma etiqueta del
// catálogo, al invalidarlo también se regenera el índice. obtenerCatalogo solo
// devuelve productos publicados (políticas RLS).
async function leerIndice() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalogo");
  const { productos } = await obtenerCatalogo();
  return construirIndice(productos);
}

export async function GET() {
  return Response.json(await leerIndice());
}
