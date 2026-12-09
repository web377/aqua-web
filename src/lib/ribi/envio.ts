// Flujo de envío de un pedido a Ribi: consultar el cliente, crearlo si no
// existe y crear el pedido. No reintenta: un POST sin respuesta es ambiguo.

import { armarCliente, armarPedido, ErrorArmado, type PedidoParaRibi } from "./armar.ts";
import type { ClienteRibi } from "./cliente.ts";
import type { ParametrosRibi } from "./config.ts";
import { ErrorRibi } from "./envoltura.ts";

async function existeCliente(api: ClienteRibi, idCliente: string): Promise<boolean> {
  try {
    const datos = await api.get(
      `/api/Clientes/${encodeURIComponent(idCliente)}`,
      undefined,
      // El documento no va a los logs.
      "/api/Clientes/{idCliente}",
    );
    return datos !== null && datos !== undefined;
  } catch (error) {
    if (error instanceof ErrorRibi && (error.status === 404 || error.code === "NOT_FOUND")) {
      return false;
    }
    throw error;
  }
}

/**
 * Consulta el pedido recién creado y compara el total con el de la web. Ribi
 * maneja decimales y redondea a 2 decimales el precio sin IVA de cada unidad
 * antes de multiplicar, así que la diferencia crece con las unidades. Se acepta
 * hasta 1 peso (redondeo del total) más 1 centavo por unidad del pedido.
 */
export async function verificarPedido(
  api: Pick<ClienteRibi, "get">,
  numero: string,
  totalCop: number,
  unidades: number,
): Promise<void> {
  const pedido = (await api.get(
    `/api/Pedidos/${encodeURIComponent(numero)}`,
    undefined,
    "/api/Pedidos/{numero}",
  )) as { total?: unknown } | null;
  if (typeof pedido?.total !== "number") {
    throw new ErrorRibi("RESPUESTA_INVALIDA", "El pedido consultado no trae total.");
  }
  const tolerancia = 1 + 0.01 * unidades;
  // Pequeño margen para el error de coma flotante al comparar centavos.
  if (Math.abs(pedido.total - totalCop) > tolerancia + 1e-6) throw new ErrorArmado("TOTAL_DIFERENTE");
}

export async function enviarPedidoARibi({
  activo,
  api,
  pedido,
  parametros,
}: {
  activo: boolean;
  api: () => ClienteRibi;
  pedido: PedidoParaRibi;
  parametros: ParametrosRibi;
}): Promise<{ numero: string }> {
  if (!activo) throw new ErrorArmado("ENVIO_INACTIVO");
  const ribi = api();
  // El pedido se arma antes de llamar a Ribi (pedir el usuario ya es una llamada):
  // si falta un dato, no se inicia sesión ni se crea el cliente.
  const sinUsuario = armarPedido(pedido, parametros, "");
  const cuerpo = { ...sinUsuario, idUsuario: await ribi.idUsuario() };

  if (!(await existeCliente(ribi, pedido.numero_documento))) {
    try {
      await ribi.post("/api/Clientes", armarCliente(pedido, parametros));
    } catch (error) {
      // 409 (u otra regla de negocio): puede que ya exista. Se consulta de nuevo.
      const yaExiste =
        error instanceof ErrorRibi &&
        (error.status === 409 || error.code === "BUSINESS_ERROR") &&
        (await existeCliente(ribi, pedido.numero_documento));
      if (!yaExiste) throw error;
    }
  }

  const respuesta = (await ribi.post("/api/Pedidos", cuerpo)) as { numero?: unknown } | null;
  if (typeof respuesta?.numero !== "string" || respuesta.numero === "") {
    // Ribi pudo haberlo creado: hay que revisarlo antes de reenviar.
    throw new ErrorRibi(
      "PEDIDO_SIN_NUMERO",
      "Ribisoft no devolvió el número del pedido.",
      [],
      "ambiguo",
    );
  }
  return { numero: respuesta.numero };
}
