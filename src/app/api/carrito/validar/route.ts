import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";
import { sanear } from "@/lib/carrito/carrito";
import { validarCarrito } from "@/lib/carrito/validar";

// Nunca se cachea ni se guarda en el navegador: depende del cuerpo enviado.
const SIN_CACHE = { "Cache-Control": "no-store" };

// Recibe solo { codigo, cantidad } por línea y devuelve los precios y el
// estado según el catálogo del servidor. No guarda nada ni usa datos personales.
export async function POST(request: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return Response.json(
      { error: "cuerpo_invalido" },
      { status: 400, headers: SIN_CACHE },
    );
  }

  const lineas = sanear(
    typeof cuerpo === "object" && cuerpo !== null
      ? (cuerpo as { lineas?: unknown }).lineas
      : undefined,
  );

  let productos;
  try {
    ({ productos } = await obtenerCatalogo());
  } catch {
    return Response.json(
      { error: "catalogo_no_disponible" },
      { status: 503, headers: SIN_CACHE },
    );
  }

  return Response.json(validarCarrito(productos, lineas), { headers: SIN_CACHE });
}
