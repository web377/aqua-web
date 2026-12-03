// Procesamiento de fotos de producto. Lo usan el panel (Server Actions) y
// scripts/cargar-fotos.ts, así que no lleva "server-only" ni alias, y los
// imports relativos incluyen la extensión (Node los ejecuta directamente).

import { randomUUID } from "node:crypto";
import sharp from "sharp";

export const BUCKET_FOTOS = "productos";
export const LADO_MAXIMO = 1600;

const FORMATOS = new Set(["jpeg", "png", "webp"]);

/** El contenido no es una imagen JPG, PNG o WebP que se pueda leer. */
export class ImagenInvalida extends Error {
  constructor() {
    super("imagen_invalida");
    this.name = "ImagenInvalida";
  }
}

/**
 * Devuelve la foto como WebP de máximo 1600 px por lado y sin metadatos. El
 * formato se decide leyendo el contenido, no por la extensión ni por el tipo
 * que declare quien la envía.
 */
export async function procesarImagen(entrada: Uint8Array): Promise<Buffer> {
  try {
    const { format } = await sharp(entrada).metadata();
    if (!format || !FORMATOS.has(format)) throw new ImagenInvalida();

    // rotate() aplica la orientación EXIF antes de que se pierdan los
    // metadatos (sharp no los copia si no se le pide).
    return await sharp(entrada)
      .rotate()
      .resize({
        width: LADO_MAXIMO,
        height: LADO_MAXIMO,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new ImagenInvalida();
  }
}

/** Ruta nueva en el bucket. El nombre del archivo original no se usa. */
export function rutaDeFoto(productoId: string): string {
  return `${productoId}/${randomUUID()}.webp`;
}
