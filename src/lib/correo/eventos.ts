import "server-only";
// Qué correos salen en cada evento. Se llaman dentro de after(): ninguna de
// estas funciones lanza.

import { crearClienteServidor } from "@/lib/supabase/servidor";
import { textoMotivoCancelacion, type MetodoEntrega } from "@/lib/admin/estado-pedido";
import { enviarCorreo, registrarFalloCorreo } from "./enviar";
import {
  correoPagoConfirmado,
  correoPedidoAviso,
  correoPedidoCreado,
  correoPedidoEnviado,
  correoPqrAcuse,
  correoPqrAviso,
  correoPqrRespuesta,
  correoReembolsoAviso,
  enlacePanel,
} from "./plantillas";

type PedidoLeido = {
  email: string;
  metodo_entrega: MetodoEntrega;
  domicilio_cop: number;
  total_cop: number;
  pedido_items: {
    nombre_producto: string;
    presentacion: string;
    aroma: string | null;
    cantidad: number;
    subtotal_cop: number;
  }[];
};

async function leerPedido(numero: string): Promise<PedidoLeido | null> {
  const { data, error } = await crearClienteServidor()
    .from("pedidos")
    .select(
      `email, metodo_entrega, domicilio_cop, total_cop,
       pedido_items (nombre_producto, presentacion, aroma, cantidad, subtotal_cop)`,
    )
    .eq("numero", numero)
    .maybeSingle();
  return error ? null : (data as unknown as PedidoLeido | null);
}

export async function correosPedidoCreado(numero: string): Promise<void> {
  try {
    const pedido = await leerPedido(numero);
    if (!pedido) {
      registrarFalloCorreo("pedido_creado_cliente", numero);
      registrarFalloCorreo("pedido_creado_aviso", numero);
      return;
    }
    await Promise.all([
      enviarCorreo(
        "pedido_creado_cliente",
        numero,
        pedido.email,
        correoPedidoCreado({
          numero,
          metodoEntrega: pedido.metodo_entrega,
          items: pedido.pedido_items.map((i) => ({
            nombre: i.nombre_producto,
            presentacion: i.presentacion,
            aroma: i.aroma,
            cantidad: i.cantidad,
            subtotalCop: i.subtotal_cop,
          })),
          domicilioCop: pedido.domicilio_cop,
          totalCop: pedido.total_cop,
          enlaceConsulta: enlacePanel(process.env.SITE_URL, "/consultar-pedido"),
        }),
      ),
      enviarCorreo(
        "pedido_creado_aviso",
        numero,
        process.env.CORREO_AVISOS,
        correoPedidoAviso({
          numero,
          totalCop: pedido.total_cop,
          enlace: enlacePanel(process.env.SITE_URL, `/admin/pedidos/${numero}`),
        }),
      ),
    ]);
  } catch {
    registrarFalloCorreo("pedido_creado_cliente", numero);
  }
}

/**
 * Solo el aviso a Aqua de un pedido nuevo (la misma plantilla de
 * correosPedidoCreado). Con pago en línea sale al confirmarse el pago.
 */
export async function correoAvisoPedidoAqua(numero: string): Promise<void> {
  try {
    const pedido = await leerPedido(numero);
    if (!pedido) {
      registrarFalloCorreo("pedido_creado_aviso", numero);
      return;
    }
    await enviarCorreo(
      "pedido_creado_aviso",
      numero,
      process.env.CORREO_AVISOS,
      correoPedidoAviso({
        numero,
        totalCop: pedido.total_cop,
        enlace: enlacePanel(process.env.SITE_URL, `/admin/pedidos/${numero}`),
      }),
    );
  } catch {
    registrarFalloCorreo("pedido_creado_aviso", numero);
  }
}

/**
 * Aviso a Aqua cuando Mercado Pago devolvió el dinero solo. El motivo sale del
 * pedido (cancelado_motivo); sin él, el pedido ya estaba cancelado cuando se
 * aprobó el pago. Nunca lleva datos del cliente.
 */
export async function correoAvisoReembolso(numero: string): Promise<void> {
  try {
    const { data, error } = await crearClienteServidor()
      .from("pedidos")
      .select("cancelado_motivo")
      .eq("numero", numero)
      .maybeSingle();
    if (error || !data) {
      registrarFalloCorreo("reembolso_aviso", numero);
      return;
    }
    const motivo =
      textoMotivoCancelacion((data as { cancelado_motivo: string | null }).cancelado_motivo) ??
      "El pedido ya estaba cancelado cuando se aprobó el pago";
    await enviarCorreo(
      "reembolso_aviso",
      numero,
      process.env.CORREO_AVISOS,
      correoReembolsoAviso({
        numero,
        motivo,
        enlace: enlacePanel(process.env.SITE_URL, `/admin/pedidos/${numero}`),
      }),
    );
  } catch {
    registrarFalloCorreo("reembolso_aviso", numero);
  }
}

export async function correoDeEstadoPedido(
  numero: string,
  nuevo: "pagado" | "enviado",
  nota: string | null,
): Promise<void> {
  const tipo = nuevo === "pagado" ? "pago_confirmado" : "pedido_enviado";
  try {
    const pedido = await leerPedido(numero);
    if (!pedido) {
      registrarFalloCorreo(tipo, numero);
      return;
    }
    await enviarCorreo(
      tipo,
      numero,
      pedido.email,
      nuevo === "pagado"
        ? correoPagoConfirmado(numero)
        : correoPedidoEnviado(numero, nota),
    );
  } catch {
    registrarFalloCorreo(tipo, numero);
  }
}

export async function correosPqrRecibida(pqr: {
  radicado: string;
  tipo: string;
  email: string;
}): Promise<void> {
  const { radicado } = pqr;
  try {
    await Promise.all([
      enviarCorreo("pqr_acuse", radicado, pqr.email, correoPqrAcuse(radicado)),
      enviarCorreo(
        "pqr_aviso",
        radicado,
        process.env.CORREO_AVISOS,
        correoPqrAviso({
          radicado,
          tipo: pqr.tipo,
          enlace: enlacePanel(process.env.SITE_URL, `/admin/pqr/${radicado}`),
        }),
      ),
    ]);
  } catch {
    registrarFalloCorreo("pqr_acuse", radicado);
  }
}

export async function correoRespuestaPqr(
  radicado: string,
  respuesta: string,
): Promise<void> {
  try {
    const { data, error } = await crearClienteServidor()
      .from("pqr")
      .select("email")
      .eq("radicado", radicado)
      .maybeSingle();
    if (error || !data) {
      registrarFalloCorreo("pqr_respuesta", radicado);
      return;
    }
    await enviarCorreo(
      "pqr_respuesta",
      radicado,
      data.email as string,
      correoPqrRespuesta(radicado, respuesta),
    );
  } catch {
    registrarFalloCorreo("pqr_respuesta", radicado);
  }
}
