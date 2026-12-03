// Escritura de fotos en Storage y en productos.imagen_path. Recibe un cliente
// con la llave secreta (panel y script): solo service_role puede escribir.

import type { SupabaseClient } from "@supabase/supabase-js";
import { BUCKET_FOTOS, rutaDeFoto } from "./procesar.ts";

async function anotarRuta(
  supabase: SupabaseClient,
  productoId: string,
  ruta: string | null,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("productos")
    .update({ imagen_path: ruta })
    .eq("id", productoId)
    .select("id");
  return !error && data?.length === 1;
}

// Si falla el borrado queda un archivo huérfano, pero el producto ya está bien:
// no vale la pena reportar el cambio como fallido.
async function borrar(supabase: SupabaseClient, ruta: string): Promise<void> {
  await supabase.storage.from(BUCKET_FOTOS).remove([ruta]);
}

/** Sube la foto ya procesada, la asigna al producto y borra la anterior. */
export async function guardarFoto(
  supabase: SupabaseClient,
  productoId: string,
  anterior: string | null,
  webp: Buffer,
): Promise<void> {
  const ruta = rutaDeFoto(productoId);
  const { error } = await supabase.storage
    .from(BUCKET_FOTOS)
    // El nombre es único: el archivo nunca cambia y se puede guardar un año.
    .upload(ruta, webp, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) throw new Error("foto_no_subida");

  // La anterior se borra solo cuando el producto ya apunta a la nueva.
  if (!(await anotarRuta(supabase, productoId, ruta))) {
    await borrar(supabase, ruta);
    throw new Error("foto_no_asignada");
  }
  if (anterior) await borrar(supabase, anterior);
}

export async function quitarFoto(
  supabase: SupabaseClient,
  productoId: string,
  anterior: string,
): Promise<void> {
  if (!(await anotarRuta(supabase, productoId, null))) {
    throw new Error("foto_no_quitada");
  }
  await borrar(supabase, anterior);
}
