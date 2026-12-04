import "server-only";
// Productos para el panel, con el cliente de servidor (incluye los no
// publicados): llamar siempre después de requerirAdmin().

import { crearClienteServidor } from "@/lib/supabase/servidor";

export type VarianteAdmin = {
  id: string;
  codigo_ribi: string;
  presentacion: string;
  aroma: string | null;
  precio_cop: number | null;
  disponible: boolean;
  /** Sin la migración 0015 no viene. */
  ribi_activa?: boolean;
  actualizado_en: string;
};

export type ProductoAdmin = {
  id: string;
  nombre: string;
  descripcion: string | null;
  imagen_path: string | null;
  publicado: boolean;
  destacado: boolean;
  actualizado_en: string;
  lineas: { slug: string; nombre: string };
  variantes: VarianteAdmin[];
};

const COLUMNAS = `id, nombre, descripcion, imagen_path, publicado, destacado, actualizado_en,
  lineas (slug, nombre),
  variantes (*)`;

function consulta() {
  return crearClienteServidor()
    .from("productos")
    .select(COLUMNAS)
    .order("orden", { referencedTable: "variantes" });
}

export async function listarLineasAdmin(): Promise<{ id: string; nombre: string }[]> {
  const { data, error } = await crearClienteServidor()
    .from("lineas")
    .select("id, nombre")
    .order("orden");
  if (error || !data) throw new Error("lineas_consulta_fallida");
  return data as { id: string; nombre: string }[];
}

export async function listarProductosAdmin(): Promise<ProductoAdmin[]> {
  // El catálogo tiene unos 200 productos: caben en una sola respuesta (máximo
  // 1000) y la búsqueda y los filtros se aplican en memoria.
  const { data, error } = await consulta().order("nombre");
  if (error || !data) throw new Error("productos_consulta_fallida");
  return data as unknown as ProductoAdmin[];
}

export async function obtenerProductoAdmin(
  id: string,
): Promise<ProductoAdmin | null> {
  const { data, error } = await consulta().eq("id", id).maybeSingle();
  if (error) throw new Error("productos_consulta_fallida");
  return data as unknown as ProductoAdmin | null;
}
