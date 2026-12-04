import "server-only";
// Lectura para la sección "Precios Ribi": llamar siempre después de requerirAdmin().

import {
  filasDeVariantes,
  ordenarPorVariacion,
  variacionDe,
  type FilaVariante,
} from "@/lib/precios/detalle";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type UltimaSincronizacion = {
  inicio: string;
  fin: string | null;
  modo: "simulacion" | "aplicacion";
  estado: "en_curso" | "exitosa" | "fallida";
  actualizados: number;
  sin_precio: number;
  retenidos: number;
  codigo_error: string | null;
};

export type PrecioRetenido = {
  id: string;
  codigo: string;
  producto: string;
  /** Presentación y aroma. */
  detalle: string;
  actual: number | null;
  retenido: number;
  variacion: number | null;
};

type FilaRetenida = {
  id: string;
  codigo_ribi: string;
  precio_cop: number | null;
  precio_ribi_retenido: number;
  presentacion: string;
  aroma: string | null;
  productos: { nombre: string };
};

export type DesactivacionesRetenidas = {
  /** Fecha de la lista, para no decidir sobre una que ya cambió. */
  vista: string;
  filas: FilaVariante[];
};

type FilaDesactivacion = {
  detectada_en: string;
  variantes: {
    codigo_ribi: string;
    presentacion: string;
    aroma: string | null;
    productos: { nombre: string };
  };
};

export async function leerPreciosRibi(): Promise<{
  ultima: UltimaSincronizacion | null;
  retenidos: PrecioRetenido[];
  desactivaciones: DesactivacionesRetenidas;
}> {
  const supabase = crearClienteServidor();
  const [ultima, retenidos, apagar] = await Promise.all([
    supabase
      .from("ribi_sincronizaciones")
      .select("inicio, fin, modo, estado, actualizados, sin_precio, retenidos, codigo_error")
      .order("inicio", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("variantes")
      .select(
        "id, codigo_ribi, precio_cop, precio_ribi_retenido, presentacion, aroma, productos(nombre)",
      )
      .not("precio_ribi_retenido", "is", null)
      .order("codigo_ribi"),
    supabase
      .from("ribi_desactivaciones_retenidas")
      .select("detectada_en, variantes(codigo_ribi, presentacion, aroma, productos(nombre))"),
  ]);
  if (ultima.error || retenidos.error || apagar.error) {
    throw new Error("precios_consulta_fallida");
  }
  const lista = apagar.data as unknown as FilaDesactivacion[];

  return {
    ultima: ultima.data as UltimaSincronizacion | null,
    desactivaciones: {
      vista: lista[0]?.detectada_en ?? "",
      filas: filasDeVariantes(
        lista.map((f) => f.variantes.codigo_ribi),
        new Map(
          lista.map(({ variantes: v }) => [
            v.codigo_ribi,
            {
              producto: v.productos.nombre,
              detalle: [v.presentacion, v.aroma].filter(Boolean).join(" · "),
            },
          ]),
        ),
      ),
    },
    retenidos: ordenarPorVariacion(
      (retenidos.data as unknown as FilaRetenida[]).map((v) => ({
        id: v.id,
        codigo: v.codigo_ribi,
        producto: v.productos.nombre,
        detalle: [v.presentacion, v.aroma].filter(Boolean).join(" · "),
        actual: v.precio_cop,
        retenido: v.precio_ribi_retenido,
        variacion: variacionDe(v.precio_cop, v.precio_ribi_retenido),
      })),
    ),
  };
}
