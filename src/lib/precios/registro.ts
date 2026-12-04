// Sincronización completa contra Supabase, con su registro en
// ribi_sincronizaciones. Es el único camino que escribe precios (junto con la
// aprobación de un retenido, que usa la misma función SQL). La comparten el
// panel, el cron (./ejecutar.ts) y scripts/sincronizar-precios.ts, que Node
// ejecuta directamente: sin alias @/ ni Next.js.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClienteRibi } from "../ribi/cliente.ts";
import { descargarIvas, descargarPrecios } from "../ribi/precios.ts";
import {
  correrSincronizacion,
  datosParaAplicar,
  type Calculo,
  type Modo,
  type VarianteWeb,
} from "./sincronizacion.ts";

const TAMANO_PAGINA = 1000;

export type Origen = "cron" | "panel" | "script";

type FilaVariante = {
  id: string;
  codigo_ribi: string;
  precio_cop: number | null;
  iva_porcentaje: number | null;
  ribi_activa: boolean;
  presentacion: string;
  aroma: string | null;
  productos: { nombre: string };
};

const errorDeBase = () => Object.assign(new Error("base de datos"), { code: "BASE_DE_DATOS" });

/** Lo que se muestra de una variante en el resultado. */
export type Ficha = {
  producto: string;
  /** Presentación y aroma. */
  detalle: string;
  precio: number | null;
};

async function leerVariantes(supabase: SupabaseClient) {
  const filas: (VarianteWeb & Ficha & { id: string })[] = [];
  // PostgREST devuelve como máximo 1000 filas por consulta: se lee por páginas.
  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await supabase
      .from("variantes")
      .select(
        "id, codigo_ribi, precio_cop, iva_porcentaje, ribi_activa, presentacion, aroma, productos(nombre)",
      )
      .order("id")
      .range(desde, desde + TAMANO_PAGINA - 1);
    if (error) throw errorDeBase();
    for (const f of data as unknown as FilaVariante[]) {
      filas.push({
        id: f.id,
        codigo_ribi: f.codigo_ribi,
        precio_cop: f.precio_cop,
        iva_porcentaje: f.iva_porcentaje,
        ribi_activa: f.ribi_activa,
        producto: f.productos.nombre,
        detalle: [f.presentacion, f.aroma].filter(Boolean).join(" · "),
        precio: f.precio_cop,
      });
    }
    if (data.length < TAMANO_PAGINA) return filas;
  }
}

// La lista retenida es siempre la de la última aplicación: se reemplaza entera.
async function guardarRetenidas(supabase: SupabaseClient, ids: string[]) {
  const tabla = "ribi_desactivaciones_retenidas";
  const borrado = await supabase.from(tabla).delete().not("variante_id", "is", null);
  if (borrado.error) throw errorDeBase();
  if (ids.length === 0) return;
  const { error } = await supabase.from(tabla).insert(ids.map((variante_id) => ({ variante_id })));
  if (error) throw errorDeBase();
}

// Solo un código: los mensajes podrían traer datos que no deben guardarse.
function codigoDe(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : "ERROR_INTERNO";
}

export type Resultado =
  | { ok: true; calculo: Calculo; fichas: Map<string, Ficha> }
  | { ok: false; codigo: string };

export async function sincronizarConRegistro({
  supabase,
  ribi,
  lista,
  modo,
  origen,
}: {
  supabase: SupabaseClient;
  /** Se piden al usarlos: un error de configuración también queda registrado. */
  ribi: () => Pick<ClienteRibi, "get">;
  lista: () => number;
  modo: Modo;
  origen: Origen;
}): Promise<Resultado> {
  const registro = await supabase
    .from("ribi_sincronizaciones")
    .insert({ modo })
    .select("id")
    .single();
  if (registro.error) return { ok: false, codigo: "BASE_DE_DATOS" };
  const id = registro.data.id as string;

  try {
    const fichas = new Map<string, Ficha>();
    const ids = new Map<string, string>();
    const calculo = await correrSincronizacion(
      {
        descargar: () => descargarPrecios(ribi(), lista()),
        descargarIvas: () => descargarIvas(ribi()),
        leerVariantes: async () => {
          const variantes = await leerVariantes(supabase);
          for (const v of variantes) {
            fichas.set(v.codigo_ribi, v);
            ids.set(v.codigo_ribi, v.id);
          }
          return variantes;
        },
        aplicar: async (calculo) => {
          // Antes de los precios: si falla, no se aplica nada.
          await guardarRetenidas(
            supabase,
            calculo.desactivacionesRetenidas.map((codigo) => ids.get(codigo)!),
          );
          const { error } = await supabase.rpc("aplicar_precios", {
            p: datosParaAplicar(calculo, id, origen),
          });
          if (error) throw errorDeBase();
        },
      },
      modo,
    );
    // Al aplicar, la función SQL ya cerró el registro en la misma transacción.
    if (modo === "simulacion") {
      await supabase
        .from("ribi_sincronizaciones")
        .update({
          fin: new Date().toISOString(),
          estado: "exitosa",
          actualizados: calculo.cambios.length,
          sin_precio: calculo.sinPrecio.length,
          retenidos: calculo.retenidos.length,
        })
        .eq("id", id);
    }
    return { ok: true, calculo, fichas };
  } catch (error) {
    const codigo = codigoDe(error);
    await supabase
      .from("ribi_sincronizaciones")
      .update({ fin: new Date().toISOString(), estado: "fallida", codigo_error: codigo })
      .eq("id", id);
    return { ok: false, codigo };
  }
}
