"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requerirAdmin } from "@/lib/admin/acceso";
import {
  MAXIMO_MOTIVO,
  esBusquedaPorDigitos,
  esNumeroDePedido,
  leerMotivo,
  mensajeDeErrorDeCambio,
} from "@/lib/admin/estado-pedido";
import {
  buscarPorDocumento,
  cambiarEstadoPedido,
  type ListaDePedidos,
} from "@/lib/admin/pedidos";
import { correoDeEstadoPedido } from "@/lib/correo/eventos";

// Ninguna acción registra nada: el documento y el motivo pueden ser datos
// personales. Reciben FormData porque en desarrollo Next imprime los argumentos
// en la terminal y así no aparecen.

// Búsqueda por documento. Va por POST para que no quede en la URL, el historial
// ni los registros del servidor.
export async function buscarPorDigitos(
  datos: FormData,
): Promise<ListaDePedidos> {
  // Primero la sesión: una Server Action se puede invocar sin pasar por la página.
  await requerirAdmin();
  const documento = String(datos.get("q") ?? "").trim();
  if (!esBusquedaPorDigitos(documento)) return { filas: [], total: 0 };
  return buscarPorDocumento(documento);
}

export type EstadoAccion = { error?: string; hecho?: boolean };

const ERROR_GENERICO = mensajeDeErrorDeCambio({});

async function cambiarEstado(
  datos: FormData,
  nuevo: "pagado" | "cancelado" | "enviado" | "entregado",
): Promise<EstadoAccion> {
  // El admin sale de la sesión validada en el servidor, nunca del formulario.
  const admin = await requerirAdmin();

  const numero = String(datos.get("numero") ?? "");
  if (!esNumeroDePedido(numero)) return { error: ERROR_GENERICO };

  // Solo al cancelar (motivo) y al enviar (guía) hay texto opcional.
  const nota =
    nuevo === "cancelado" || nuevo === "enviado"
      ? leerMotivo(String(datos.get("nota") ?? ""))
      : null;
  if (nota === false) {
    return { error: `El texto admite máximo ${MAXIMO_MOTIVO} caracteres.` };
  }

  try {
    const error = await cambiarEstadoPedido({
      numero,
      nuevo,
      adminId: admin.id,
      actor: admin.email ?? admin.id,
      nota,
    });
    // Sin revalidar: la página quitaría los botones y con ellos este aviso.
    if (error) return { error: mensajeDeErrorDeCambio(error) };
  } catch {
    return { error: ERROR_GENERICO };
  }

  // Solo si el cambio se guardó; el correo no puede hacer fallar la acción.
  if (nuevo === "pagado" || nuevo === "enviado") {
    after(() => correoDeEstadoPedido(numero, nuevo, nota));
  }

  // Todo el layout de /admin: así se actualiza también el contador del menú.
  revalidatePath("/admin", "layout");
  return { hecho: true };
}

export async function confirmarPago(
  _anterior: EstadoAccion,
  datos: FormData,
): Promise<EstadoAccion> {
  return cambiarEstado(datos, "pagado");
}

export async function cancelarPedido(
  _anterior: EstadoAccion,
  datos: FormData,
): Promise<EstadoAccion> {
  return cambiarEstado(datos, "cancelado");
}

export async function marcarEnviado(
  _anterior: EstadoAccion,
  datos: FormData,
): Promise<EstadoAccion> {
  return cambiarEstado(datos, "enviado");
}

export async function marcarEntregado(
  _anterior: EstadoAccion,
  datos: FormData,
): Promise<EstadoAccion> {
  return cambiarEstado(datos, "entregado");
}
