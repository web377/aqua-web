import "server-only";
// Estado de Ribi de un pedido y envío. Quien lo llama ya autorizó con
// requerirAdmin().

import { after } from "next/server";
import { alertarPedidoEnError } from "@/lib/correo/alertas";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { envioActivo, leerParametros } from "./config";
import { enviarConRegistro, marcarInterrumpidos, type Desde } from "./envio-registro";
import { INTERRUMPIDO } from "./envoltura";
import { clienteRibi } from "./servidor";

export type EstadoRibi = "pendiente" | "enviando" | "enviado" | "error";

export type RibiDePedido = {
  ribi_estado: EstadoRibi | null;
  ribi_numero: string | null;
  ribi_intentos: number;
  ribi_ultimo_error: string | null;
  ribi_actualizado_en: string | null;
};

/** null si no se puede leer (por ejemplo, sin la migración 0014). */
export async function leerRibiDePedido(numero: string): Promise<RibiDePedido | null> {
  const { data } = await crearClienteServidor()
    .from("pedidos")
    .select("ribi_estado, ribi_numero, ribi_intentos, ribi_ultimo_error, ribi_actualizado_en")
    .eq("numero", numero)
    .maybeSingle();
  return data as RibiDePedido | null;
}

/** Devuelve null si se envió, o el código del error. */
export async function enviarYRegistrar(
  numero: string,
  desde: Desde,
  revisado = false,
): Promise<string | null> {
  if (!envioActivo(process.env)) return "ENVIO_INACTIVO";
  const { codigo, enError } = await enviarConRegistro({
    supabase: crearClienteServidor(),
    numero,
    desde,
    api: clienteRibi,
    parametros: () => leerParametros(process.env),
    revisado,
  });
  if (enError && codigo) await alertarPedidoEnError(numero, codigo);
  return codigo;
}

/**
 * Pasa a error los envíos que se cortaron. No hay un proceso propio: se llama al
 * abrir los pedidos en el panel y en el cron diario. Nunca lanza.
 */
export async function revisarInterrumpidos(): Promise<void> {
  try {
    const numeros = await marcarInterrumpidos(crearClienteServidor());
    if (numeros.length > 0) {
      // El correo no debe demorar la página.
      after(() => alertarPedidoEnError(numeros[0], INTERRUMPIDO));
    }
  } catch {
    console.error("ribi: no se pudo revisar los envíos interrumpidos");
  }
}

/**
 * Envío al confirmar el pago: nunca lanza ni reintenta. El panel lo espera; un
 * camino sin nadie mirando (el webhook) lo llama dentro de after().
 */
export async function enviarPagadoARibi(numero: string): Promise<void> {
  try {
    await enviarYRegistrar(numero, "pendiente");
  } catch {
    // Solo el número: el error podría traer datos personales.
    console.error("ribi: no se pudo enviar el pedido", numero);
  }
}
