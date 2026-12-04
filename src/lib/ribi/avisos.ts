// Máximo un correo de alerta por tipo cada 24 horas, anotado en ribi_avisos.
// Y la regla de "sincronización atrasada". Sin envío ni Next.js.

import type { SupabaseClient } from "@supabase/supabase-js";

export type TipoAviso = "sincronizacion_fallida" | "sincronizacion_atrasada" | "pedido_error";

const DIA_MS = 24 * 60 * 60_000;
export const ATRASO_MS = 26 * 60 * 60_000;

/**
 * Reserva el turno antes de enviar, para que dos avisos a la vez no salgan
 * ambos. Si el correo no sale, se libera. Devuelve si se envió.
 */
export async function avisarUnaVezAlDia(
  supabase: SupabaseClient,
  tipo: TipoAviso,
  enviar: () => Promise<boolean>,
  ahora: number = Date.now(),
): Promise<boolean> {
  const enviado_en = new Date(ahora).toISOString();

  // Primer aviso del tipo: la inserción devuelve fila solo si no existía.
  const nuevo = await supabase
    .from("ribi_avisos")
    .upsert({ tipo, enviado_en }, { onConflict: "tipo", ignoreDuplicates: true })
    .select("tipo");
  if (nuevo.error) return false;

  if (!nuevo.data.length) {
    const vencido = await supabase
      .from("ribi_avisos")
      .update({ enviado_en })
      .eq("tipo", tipo)
      .lte("enviado_en", new Date(ahora - DIA_MS).toISOString())
      .select("tipo");
    if (vencido.error || !vencido.data.length) return false;
  }

  if (await enviar()) return true;
  await supabase.from("ribi_avisos").delete().eq("tipo", tipo);
  return false;
}

/** Pedidos con error de Ribi en este momento; null si no se pudo contar. */
export async function contarPedidosEnError(supabase: SupabaseClient): Promise<number | null> {
  const { count, error } = await supabase
    .from("pedidos")
    .select("numero", { count: "exact", head: true })
    .eq("ribi_estado", "error");
  return error ? null : count;
}

/**
 * Fecha de la última sincronización exitosa (modo aplicación) si lleva más de
 * 26 horas. Si nunca hubo una, cuenta desde el primer intento. undefined si no
 * hay atraso o no hay ningún registro.
 */
export async function atrasoDeSincronizacion(
  supabase: SupabaseClient,
  ahora: number = Date.now(),
): Promise<{ ultimaExitosa: string | null } | undefined> {
  const exitosa = await supabase
    .from("ribi_sincronizaciones")
    .select("inicio")
    .eq("modo", "aplicacion")
    .eq("estado", "exitosa")
    .order("inicio", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (exitosa.error) return undefined;

  let referencia = (exitosa.data?.inicio as string | undefined) ?? null;
  const ultimaExitosa = referencia;
  if (!referencia) {
    const primera = await supabase
      .from("ribi_sincronizaciones")
      .select("inicio")
      .eq("modo", "aplicacion")
      .order("inicio", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (primera.error) return undefined;
    referencia = (primera.data?.inicio as string | undefined) ?? null;
  }
  if (!referencia || ahora - Date.parse(referencia) <= ATRASO_MS) return undefined;
  return { ultimaExitosa };
}
