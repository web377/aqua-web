"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requerirAdmin } from "@/lib/admin/acceso";
import { esUuid } from "@/lib/admin/validar";
import {
  detalleDeSincronizacion,
  type FilaPrecio,
  type FilaVariante,
} from "@/lib/precios/detalle";
import { sincronizarPrecios } from "@/lib/precios/ejecutar";
import type { Modo } from "@/lib/precios/sincronizacion";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Ninguna acción registra nada.

const ESPERA_MS = 2 * 60_000;
const ERROR = "No pudimos completar la acción. Intenta de nuevo.";

export type EstadoSincronizacion = {
  error?: string;
  mensaje?: string;
  detalle?: {
    desactivan: FilaVariante[];
    reactivan: FilaVariante[];
    desactivacionesRetenidas: FilaVariante[];
    cambios: FilaPrecio[];
    retenidos: FilaPrecio[];
    sinPrecio: FilaPrecio[];
    sinIva: FilaPrecio[];
    faltantes: string[];
    invalidos: string[];
    ivas: string[];
  };
};

async function correr(modo: Modo): Promise<EstadoSincronizacion> {
  await requerirAdmin();

  // Máximo una ejecución cada 2 minutos, sea simulación o aplicación.
  const { count, error } = await crearClienteServidor()
    .from("ribi_sincronizaciones")
    .select("id", { count: "exact", head: true })
    .gte("inicio", new Date(Date.now() - ESPERA_MS).toISOString());
  if (error) return { error: ERROR };
  if (count) {
    return { error: "Ya hubo una ejecución hace menos de 2 minutos. Espera un momento." };
  }

  const resultado = await sincronizarPrecios(modo, "panel");
  revalidatePath("/admin/precios");
  if (!resultado.ok) {
    return { error: `La sincronización falló (${resultado.codigo}). No se cambió ningún precio.` };
  }
  if (modo === "aplicacion") updateTag("catalogo");

  const { calculo, fichas } = resultado;
  return {
    mensaje:
      modo === "simulacion"
        ? "Simulación terminada. No se cambió ningún precio."
        : calculo.desactivacionesRetenidas.length > 0
          ? "Precios aplicados. Las desactivaciones quedaron retenidas: revísalas abajo."
          : "¡Listo! Precios aplicados.",
    detalle: {
      ...detalleDeSincronizacion(calculo, fichas),
      faltantes: calculo.faltantes,
      invalidos: calculo.invalidos,
      ivas: calculo.ivas.map(
        (i) => `${i.codigo_ribi}: ${i.anterior ?? "sin IVA"} → ${i.nuevo} %`,
      ),
    },
  };
}

export async function simularPrecios(): Promise<EstadoSincronizacion> {
  return correr("simulacion");
}

export async function aplicarPrecios(): Promise<EstadoSincronizacion> {
  return correr("aplicacion");
}

export type EstadoRetenido = { error?: string; mensaje?: string };

// Por tandas: la lista de ids viaja en la dirección de la petición.
const TANDA = 100;

/** Aplica o descarta de una vez la lista de desactivaciones retenidas. */
export async function resolverDesactivaciones(
  _anterior: EstadoRetenido,
  datos: FormData,
): Promise<EstadoRetenido> {
  await requerirAdmin();

  const decision = String(datos.get("decision") ?? "");
  // Fecha de la lista que se vio: no se decide sobre una distinta.
  const vista = String(datos.get("vista") ?? "");
  if (decision !== "aplicar" && decision !== "descartar") return { error: ERROR };

  const supabase = crearClienteServidor();
  const { data, error } = await supabase
    .from("ribi_desactivaciones_retenidas")
    .select("variante_id, detectada_en");
  if (error) return { error: ERROR };
  if (!data.length || data.some((f) => f.detectada_en !== vista)) {
    revalidatePath("/admin/precios");
    return { error: "La lista de desactivaciones cambió. Revísala." };
  }
  const ids = data.map((f) => f.variante_id as string);

  for (let desde = 0; desde < ids.length; desde += TANDA) {
    const tanda = ids.slice(desde, desde + TANDA);
    if (decision === "aplicar") {
      const apagadas = await supabase
        .from("variantes")
        .update({ ribi_activa: false })
        .in("id", tanda);
      if (apagadas.error) {
        updateTag("catalogo");
        return { error: ERROR };
      }
    }
    const quitadas = await supabase
      .from("ribi_desactivaciones_retenidas")
      .delete()
      .in("variante_id", tanda);
    if (quitadas.error) return { error: ERROR };
  }

  if (decision === "aplicar") updateTag("catalogo");
  revalidatePath("/admin/precios");
  return {
    mensaje:
      decision === "aplicar"
        ? "¡Listo! Desactivaciones aplicadas."
        : "Listo, descartamos las desactivaciones.",
  };
}

export async function resolverRetenido(
  _anterior: EstadoRetenido,
  datos: FormData,
): Promise<EstadoRetenido> {
  await requerirAdmin();

  const id = String(datos.get("variante") ?? "");
  const decision = String(datos.get("decision") ?? "");
  // Solo sirve para comprobar que se decide sobre el precio que se vio.
  const visto = Number(datos.get("precio"));
  if (!esUuid(id) || (decision !== "aprobar" && decision !== "rechazar")) {
    return { error: ERROR };
  }

  const supabase = crearClienteServidor();
  const { data, error } = await supabase
    .from("variantes")
    .select("codigo_ribi, precio_ribi_retenido")
    .eq("id", id)
    .maybeSingle();
  if (error) return { error: ERROR };
  if (!data?.precio_ribi_retenido || data.precio_ribi_retenido !== visto) {
    revalidatePath("/admin/precios");
    return { error: "El precio retenido cambió. Revisa la lista." };
  }

  const resultado =
    decision === "aprobar"
      ? await supabase.rpc("aplicar_precios", {
          p: {
            origen: "aprobacion",
            precios: [{ codigo_ribi: data.codigo_ribi, precio: data.precio_ribi_retenido }],
          },
        })
      : await supabase
          .from("variantes")
          .update({ precio_ribi_retenido: null })
          .eq("id", id)
          .eq("precio_ribi_retenido", visto);
  if (resultado.error) return { error: ERROR };

  if (decision === "aprobar") updateTag("catalogo");
  revalidatePath("/admin/precios");
  return {
    mensaje: decision === "aprobar" ? "¡Listo! Precio aprobado." : "Listo, rechazamos el precio.",
  };
}
