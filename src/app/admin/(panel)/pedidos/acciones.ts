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
  leerSaldoReembolso,
  listarNumerosRecientes,
  registrarReembolsoPedido,
  type ListaDePedidos,
  type NumeroReciente,
} from "@/lib/admin/pedidos";
import { mensajeDeErrorDeReembolso, validarReembolso, type CampoReembolso } from "@/lib/admin/reembolso";
import { correoDeEstadoPedido } from "@/lib/correo/eventos";
import {
  enviarPagadoARibi,
  enviarYRegistrar,
  leerRibiDePedido,
  type EstadoRibi,
} from "@/lib/ribi/envio-pedido";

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

/** Números para sugerir mientras se escribe; el filtro es en el navegador. */
export async function numerosRecientes(): Promise<NumeroReciente[]> {
  await requerirAdmin();
  return listarNumerosRecientes();
}

export type EstadoAccion = {
  error?: string;
  hecho?: boolean;
  /** Cómo quedó el envío a Ribi al confirmar el pago, para el aviso. */
  ribi?: { estado: EstadoRibi | null; numero: string | null };
};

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

  // Desde el panel se espera el envío a Ribi para que el bloque Ribi muestre el
  // resultado sin recargar. El pago ya quedó guardado: enviarPagadoARibi nunca
  // lanza, y si Ribi falla o tarda (con el tiempo límite del cliente de Ribi),
  // el error solo queda registrado en el bloque.
  if (nuevo === "pagado") await enviarPagadoARibi(numero);

  // Solo para el aviso: si no se puede leer, se avisa el pago sin hablar de Ribi.
  const ribi =
    nuevo === "pagado" ? await leerRibiDePedido(numero).catch(() => null) : null;

  // Todo el layout de /admin: así se actualiza también el contador del menú.
  revalidatePath("/admin", "layout");
  return {
    hecho: true,
    ...(ribi ? { ribi: { estado: ribi.ribi_estado, numero: ribi.ribi_numero } } : {}),
  };
}

export type EstadoReembolso = {
  hecho?: boolean;
  /** Errores por campo (y "general") para mostrarlos junto al campo. */
  errores?: Partial<Record<CampoReembolso, string>>;
};

// Solo registra lo que el panel ya sabe: el dinero se devuelve fuera de aquí.
// Estado y saldo salen de la base, nunca del formulario; la nota puede ser un
// dato personal y no se registra.
export async function registrarReembolso(
  _anterior: EstadoReembolso,
  datos: FormData,
): Promise<EstadoReembolso> {
  const admin = await requerirAdmin();

  const numero = String(datos.get("numero") ?? "");
  if (!esNumeroDePedido(numero)) return { errores: { general: ERROR_GENERICO } };

  let pedido;
  try {
    pedido = await leerSaldoReembolso(numero);
  } catch {
    return { errores: { general: ERROR_GENERICO } };
  }
  if (!pedido) return { errores: { general: ERROR_GENERICO } };

  const validado = validarReembolso({
    estado: pedido.estado,
    saldoCop: pedido.totalCop - pedido.reembolsadoCop,
    tipo: String(datos.get("tipo") ?? ""),
    monto: String(datos.get("monto") ?? ""),
    medio: String(datos.get("medio") ?? ""),
    nota: String(datos.get("nota") ?? ""),
  });
  if (!validado.ok) return { errores: validado.errores };

  try {
    const error = await registrarReembolsoPedido({
      numero,
      ...validado.datos,
      adminId: admin.id,
      actor: admin.email ?? admin.id,
    });
    if (error) return { errores: { general: mensajeDeErrorDeReembolso(error) } };
  } catch {
    return { errores: { general: mensajeDeErrorDeReembolso({}) } };
  }

  revalidatePath("/admin", "layout");
  return { hecho: true };
}

async function enviarAMano(datos: FormData, desde: "pendiente" | "error"): Promise<EstadoAccion> {
  await requerirAdmin();

  const numero = String(datos.get("numero") ?? "");
  if (!esNumeroDePedido(numero)) return { error: ERROR_GENERICO };

  let codigo: string | null;
  try {
    codigo = await enviarYRegistrar(numero, desde, datos.get("revisado") === "si");
  } catch {
    return { error: ERROR_GENERICO };
  }
  revalidatePath("/admin", "layout");
  return codigo ? { error: `No se pudo enviar a Ribi: ${codigo}.` } : { hecho: true };
}

/** Pedidos pagados con el envío apagado. */
export async function enviarARibi(
  _anterior: EstadoAccion,
  datos: FormData,
): Promise<EstadoAccion> {
  return enviarAMano(datos, "pendiente");
}

/** Reenvío manual: solo pedidos en error y sin número de Ribi. */
export async function reenviarARibi(
  _anterior: EstadoAccion,
  datos: FormData,
): Promise<EstadoAccion> {
  return enviarAMano(datos, "error");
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
