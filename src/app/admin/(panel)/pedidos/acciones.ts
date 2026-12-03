"use server";

import { requerirAdmin } from "@/lib/admin/acceso";
import { esBusquedaPorDigitos, leerFiltros } from "@/lib/admin/estado-pedido";
import { listarPedidos, type ListaDePedidos } from "@/lib/admin/pedidos";

// Búsqueda por dígitos (documento o final del número). Va por POST para que el
// documento no quede en la URL, el historial ni los registros del servidor.
// Recibe solo el FormData: en desarrollo Next imprime los argumentos de las
// acciones en la terminal y así no aparece ningún dato personal.
export async function buscarPorDigitos(
  datos: FormData,
): Promise<ListaDePedidos> {
  // Primero la sesión: una Server Action se puede invocar sin pasar por la página.
  await requerirAdmin();
  const q = String(datos.get("q") ?? "").trim();
  // Sin 5 a 15 dígitos no se consulta (listarPedidos devolvería toda la
  // pestaña). El valor nunca se registra.
  if (!esBusquedaPorDigitos(q)) return { filas: [], total: 0 };
  const { pestana } = leerFiltros({ pestana: String(datos.get("pestana") ?? "") });
  return listarPedidos({ pestana, q, pagina: 1 });
}
