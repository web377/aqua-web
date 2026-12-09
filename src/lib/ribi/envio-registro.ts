// Envío de un pedido con su registro en la base: lo toma, lo crea en Ribi,
// verifica el total y deja el resultado. Recibe el cliente de Supabase para
// poder probarlo; la aplicación lo usa a través de ./envio-pedido.ts.

import type { SupabaseClient } from "@supabase/supabase-js";
import { ErrorArmado, type PedidoParaRibi } from "./armar.ts";
import type { ClienteRibi } from "./cliente.ts";
import type { ParametrosRibi } from "./config.ts";
import { enviarPedidoARibi, verificarPedido } from "./envio.ts";
import { ErrorRibi, INTERRUMPIDO } from "./envoltura.ts";

/** "pendiente": envío automático al confirmar el pago. "error": reenvío manual. */
export type Desde = "pendiente" | "error";

export type ResultadoEnvio = {
  /** null si se envió y el total coincide. */
  codigo: string | null;
  /** El pedido quedó guardado en estado de error. */
  enError: boolean;
};

const sinTocar = (codigo: string): ResultadoEnvio => ({ codigo, enError: false });

const MAXIMO_ENVIANDO_MS = 10 * 60_000;

/**
 * Un envío que lleva más de 10 minutos "enviando" se cortó a medias: pasa a
 * error. Devuelve los números marcados.
 */
export async function marcarInterrumpidos(
  supabase: SupabaseClient,
  ahora: number = Date.now(),
): Promise<string[]> {
  const { data, error } = await supabase
    .from("pedidos")
    .update({
      ribi_estado: "error",
      ribi_ultimo_error: INTERRUMPIDO,
      ribi_actualizado_en: new Date(ahora).toISOString(),
    })
    .eq("ribi_estado", "enviando")
    .lt("ribi_actualizado_en", new Date(ahora - MAXIMO_ENVIANDO_MS).toISOString())
    .select("numero");
  return error ? [] : data.map((p) => p.numero as string);
}

// Solo código y clasificación: el mensaje de Ribi podría traer datos personales.
function codigoDe(fallo: unknown): string {
  if (fallo instanceof ErrorRibi) return `${fallo.code} (${fallo.clasificacion})`;
  if (fallo instanceof ErrorArmado) return fallo.code;
  return String((fallo as { code?: unknown } | null)?.code ?? "ERROR_INTERNO");
}

export async function enviarConRegistro({
  supabase,
  numero,
  desde,
  api,
  parametros,
  revisado = false,
}: {
  supabase: SupabaseClient;
  numero: string;
  desde: Desde;
  api: () => ClienteRibi;
  parametros: () => ParametrosRibi;
  /** Alguien confirmó que revisó en Ribi: exigido tras un envío interrumpido. */
  revisado?: boolean;
}): Promise<ResultadoEnvio> {
  const { data, error } = await supabase
    .from("pedidos")
    .select(
      `numero, tipo_documento, numero_documento, regimen, nombre, email, telefono,
       metodo_entrega, id_departamento_ribi, id_ciudad_ribi, direccion,
       domicilio_cop, total_cop, ribi_intentos, ribi_ultimo_error,
       pedido_items (codigo_ribi, cantidad, precio_unitario_cop, iva_porcentaje)`,
    )
    .eq("numero", numero)
    .maybeSingle();
  if (error || !data) return sinTocar("BASE_DE_DATOS");
  const { pedido_items, ribi_intentos, ribi_ultimo_error, total_cop, ...resto } =
    data as unknown as Omit<PedidoParaRibi, "items"> & {
      ribi_intentos: number;
      ribi_ultimo_error: string | null;
      total_cop: number;
      pedido_items: PedidoParaRibi["items"];
    };
  if (desde === "error" && ribi_ultimo_error === INTERRUMPIDO && !revisado) {
    return sinTocar("FALTA_REVISAR");
  }

  // Solo uno puede tomar el pedido: el cambio exige que siga en el estado de partida.
  let toma = supabase
    .from("pedidos")
    .update({
      ribi_estado: "enviando",
      ribi_intentos: ribi_intentos + 1,
      ribi_actualizado_en: new Date().toISOString(),
    })
    .eq("numero", numero)
    .eq("ribi_estado", desde);
  // Si Ribi ya devolvió un número, reenviar duplicaría el pedido.
  if (desde === "error") toma = toma.is("ribi_numero", null);
  const tomado = await toma.select("numero");
  if (tomado.error) return sinTocar("BASE_DE_DATOS");
  if (!tomado.data.length) return sinTocar("NO_PENDIENTE");

  const guardar = (cambios: Record<string, unknown>) =>
    supabase
      .from("pedidos")
      .update({ ...cambios, ribi_actualizado_en: new Date().toISOString() })
      .eq("numero", numero);

  let codigo: string | null = null;
  let creado: string | null = null;
  try {
    const ribi = api();
    const enviado = await enviarPedidoARibi({
      activo: true,
      api: () => ribi,
      pedido: { ...resto, items: pedido_items },
      parametros: parametros(),
    });
    creado = enviado.numero;
    // Se guarda antes de verificar: si algo se corta, el número no se pierde.
    await guardar({ ribi_numero: creado });
    const unidades = pedido_items.reduce((suma, item) => suma + item.cantidad, 0);
    await verificarPedido(ribi, creado, total_cop, unidades);
  } catch (fallo) {
    codigo = codigoDe(fallo);
    // Creado pero sin verificar: se distingue de un fallo al crearlo.
    if (creado && codigo !== "TOTAL_DIFERENTE") codigo = `${codigo} al verificar`;
  }

  const guardado = await guardar(
    codigo
      ? { ribi_estado: "error", ribi_ultimo_error: codigo, ...(creado && { ribi_numero: creado }) }
      : {
          ribi_estado: "enviado",
          ribi_numero: creado,
          ribi_enviado_en: new Date().toISOString(),
          ribi_ultimo_error: null,
        },
  );
  if (guardado.error) return sinTocar("BASE_DE_DATOS");
  return { codigo, enError: codigo !== null };
}
