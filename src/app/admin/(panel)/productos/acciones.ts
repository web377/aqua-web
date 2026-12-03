"use server";

import { updateTag } from "next/cache";
import { requerirAdmin } from "@/lib/admin/acceso";
import { MAXIMO_DESCRIPCION, esUuid } from "@/lib/admin/validar";
import { guardarFoto, quitarFoto } from "@/lib/imagenes/guardar";
import { ImagenInvalida, procesarImagen } from "@/lib/imagenes/procesar";
import { MAXIMO_BYTES_FOTO } from "@/lib/imagenes/reduccion";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Ninguna acción registra nada. Reciben FormData porque en desarrollo Next
// imprime los argumentos en la terminal.

export type EstadoProducto = { error?: string; mensaje?: string };

const ERROR = "No pudimos guardar el cambio. Intenta de nuevo.";

export async function guardarProducto(
  _anterior: EstadoProducto,
  datos: FormData,
): Promise<EstadoProducto> {
  await requerirAdmin();

  const id = String(datos.get("id") ?? "");
  if (!esUuid(id)) return { error: ERROR };

  // El formulario envía \r\n; el campo cuenta cada salto como un carácter.
  const descripcion = String(datos.get("descripcion") ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
  if (descripcion.length > MAXIMO_DESCRIPCION) {
    return {
      error: `La descripción admite máximo ${MAXIMO_DESCRIPCION} caracteres.`,
    };
  }

  const disponibles: string[] = [];
  const agotadas: string[] = [];
  for (const [campo, valor] of datos.entries()) {
    if (!campo.startsWith("variante:")) continue;
    const variante = campo.slice("variante:".length);
    if (!esUuid(variante)) return { error: ERROR };
    if (valor === "disponible") disponibles.push(variante);
    else if (valor === "agotado") agotadas.push(variante);
    else return { error: ERROR };
  }

  try {
    const supabase = crearClienteServidor();
    const { data, error } = await supabase
      .from("productos")
      .update({
        descripcion: descripcion || null,
        publicado: datos.get("publicado") === "on",
      })
      .eq("id", id)
      .select("id");
    if (error || data?.length !== 1) return { error: ERROR };

    for (const [disponible, ids] of [
      [true, disponibles],
      [false, agotadas],
    ] as const) {
      if (ids.length === 0) continue;
      // producto_id: no se pueden tocar variantes de otro producto.
      const resultado = await supabase
        .from("variantes")
        .update({ disponible })
        .eq("producto_id", id)
        .in("id", ids);
      if (resultado.error) {
        // El producto ya cambió: la tienda debe reflejarlo.
        updateTag("catalogo");
        return {
          error:
            "Guardamos el producto, pero no la disponibilidad. Intenta de nuevo.",
        };
      }
    }
  } catch {
    return { error: ERROR };
  }

  updateTag("catalogo");
  return { mensaje: "Cambios guardados." };
}

// Ruta de la foto actual; undefined si el producto no existe.
async function fotoActual(
  supabase: ReturnType<typeof crearClienteServidor>,
  id: string,
): Promise<string | null | undefined> {
  const { data, error } = await supabase
    .from("productos")
    .select("imagen_path")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("productos_consulta_fallida");
  return data ? (data.imagen_path as string | null) : undefined;
}

export async function subirFoto(
  _anterior: EstadoProducto,
  datos: FormData,
): Promise<EstadoProducto> {
  await requerirAdmin();

  const id = String(datos.get("id") ?? "");
  const archivo = datos.get("foto");
  if (!esUuid(id)) return { error: ERROR };
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { error: "Elige una foto." };
  }
  // El navegador ya reduce la foto; esto es el tope que se acepta en el servidor.
  if (archivo.size > MAXIMO_BYTES_FOTO) {
    return { error: "La foto pesa demasiado. Intenta con otra." };
  }

  try {
    const supabase = crearClienteServidor();
    const anterior = await fotoActual(supabase, id);
    if (anterior === undefined) return { error: ERROR };
    const webp = await procesarImagen(
      new Uint8Array(await archivo.arrayBuffer()),
    );
    await guardarFoto(supabase, id, anterior, webp);
  } catch (error) {
    return {
      error:
        error instanceof ImagenInvalida
          ? "El archivo no es una imagen JPG, PNG o WebP válida."
          : "No pudimos subir la foto. Intenta de nuevo.",
    };
  }

  updateTag("catalogo");
  return { mensaje: "Foto guardada." };
}

export async function eliminarFoto(
  _anterior: EstadoProducto,
  datos: FormData,
): Promise<EstadoProducto> {
  await requerirAdmin();

  const id = String(datos.get("id") ?? "");
  if (!esUuid(id)) return { error: ERROR };

  try {
    const supabase = crearClienteServidor();
    const anterior = await fotoActual(supabase, id);
    if (anterior === undefined) return { error: ERROR };
    if (anterior) await quitarFoto(supabase, id, anterior);
  } catch {
    return { error: "No pudimos quitar la foto. Intenta de nuevo." };
  }

  updateTag("catalogo");
  return { mensaje: "Foto quitada." };
}
