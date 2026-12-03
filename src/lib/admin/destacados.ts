import "server-only";
// Las dos secciones del inicio que se manejan desde el panel. Cada una tiene su
// marca y su propio orden. Llamar siempre después de requerirAdmin().

import type { SupabaseClient } from "@supabase/supabase-js";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const SECCIONES = [
  {
    id: "destacados",
    titulo: "Productos destacados",
    marca: "destacado",
    orden: "orden_destacado",
  },
  {
    id: "nuevos",
    titulo: "Recién llegados",
    marca: "nuevo",
    orden: "orden_nuevo",
  },
] as const;

export type Seccion = (typeof SECCIONES)[number];

export type ProductoDeSeccion = {
  id: string;
  nombre: string;
  publicado: boolean;
  orden: number;
};

// Mismo criterio que la tienda (lib/catalogo/inicio.ts): orden y luego nombre.
function porOrden(a: ProductoDeSeccion, b: ProductoDeSeccion): number {
  return a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es");
}

/** Productos marcados en la sección, en el orden en que se ven. */
export async function leerSeccion(
  supabase: SupabaseClient,
  seccion: Seccion,
): Promise<ProductoDeSeccion[]> {
  const { data, error } = await supabase
    .from("productos")
    .select(`id, nombre, publicado, orden:${seccion.orden}`)
    .eq(seccion.marca, true);
  if (error || !data) throw new Error("destacados_consulta_fallida");
  return (data as unknown as ProductoDeSeccion[]).sort(porOrden);
}

/** Cada sección con sus productos y los que se pueden agregar. */
export async function obtenerSecciones() {
  const supabase = crearClienteServidor();
  const { data, error } = await supabase.from("productos").select("id, nombre");
  if (error || !data) throw new Error("destacados_consulta_fallida");
  const todos = (data as { id: string; nombre: string }[]).sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es"),
  );

  return Promise.all(
    SECCIONES.map(async (seccion) => {
      const productos = await leerSeccion(supabase, seccion);
      const marcados = new Set(productos.map((p) => p.id));
      return {
        id: seccion.id,
        titulo: seccion.titulo,
        productos,
        disponibles: todos.filter((p) => !marcados.has(p.id)),
      };
    }),
  );
}
