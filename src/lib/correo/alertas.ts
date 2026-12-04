import "server-only";
// Alertas de Ribi a CORREO_ALERTAS (o CORREO_AVISOS). Ninguna lanza: un aviso
// no puede hacer fallar la operación que lo originó.

import { avisarUnaVezAlDia, contarPedidosEnError, type TipoAviso } from "@/lib/ribi/avisos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { enviarCorreo, registrarFalloCorreo, type TipoCorreo } from "./enviar";
import {
  correoAlertaDesactivacionesRetenidas,
  correoAlertaPedidoRibi,
  correoAlertaSincronizacionAtrasada,
  correoAlertaSincronizacionFallida,
  enlacePanel,
  type Correo,
} from "./plantillas";

async function alertar(
  tipo: TipoAviso,
  correoTipo: TipoCorreo,
  referencia: string,
  correo: () => Correo,
): Promise<void> {
  try {
    const para = process.env.CORREO_ALERTAS || process.env.CORREO_AVISOS;
    await avisarUnaVezAlDia(crearClienteServidor(), tipo, () =>
      enviarCorreo(correoTipo, referencia, para, correo()),
    );
  } catch {
    registrarFalloCorreo(correoTipo, referencia);
  }
}

const enlace = (ruta: string) => enlacePanel(process.env.SITE_URL, ruta);

export function alertarSincronizacionFallida(codigo: string): Promise<void> {
  return alertar("sincronizacion_fallida", "alerta_sincronizacion", codigo, () =>
    correoAlertaSincronizacionFallida({ codigo, enlace: enlace("/admin/precios") }),
  );
}

/** Cuenta como aviso de sincronización fallida: no hizo todo lo que debía. */
export function alertarDesactivacionesRetenidas(cantidad: number): Promise<void> {
  return alertar("sincronizacion_fallida", "alerta_sincronizacion", "desactivaciones", () =>
    correoAlertaDesactivacionesRetenidas({ cantidad, enlace: enlace("/admin/precios") }),
  );
}

export function alertarSincronizacionAtrasada(ultimaExitosa: string | null): Promise<void> {
  return alertar("sincronizacion_atrasada", "alerta_sincronizacion", "atraso", () =>
    correoAlertaSincronizacionAtrasada({ ultimaExitosa, enlace: enlace("/admin/precios") }),
  );
}

export async function alertarPedidoEnError(numero: string, codigo: string): Promise<void> {
  // Un fallo al contar no debe impedir el aviso.
  let enError: number | null = null;
  try {
    enError = await contarPedidosEnError(crearClienteServidor());
  } catch {
    enError = null;
  }
  await alertar("pedido_error", "alerta_pedido_ribi", numero, () =>
    correoAlertaPedidoRibi({
      numero,
      codigo,
      enError,
      enlace: enlace(`/admin/pedidos/${numero}`),
    }),
  );
}
