"use client";

import Image from "next/image";
import { startTransition, useActionState, useRef, useState } from "react";
import {
  eliminarFoto,
  subirFoto,
  type EstadoProducto,
} from "@/app/admin/(panel)/productos/acciones";

const LADO_MAXIMO = 1600;
// Por debajo del límite de 4.5 MB por petición de Vercel, con margen.
const MAXIMO_BYTES = 4 * 1024 * 1024;

// Reduce la foto en el navegador antes de enviarla. El servidor la vuelve a
// validar y procesar de todos modos.
async function reducir(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo, {
    imageOrientation: "from-image",
  });
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  const contexto = lienzo.getContext("2d");
  if (!contexto) throw new Error("sin_canvas");
  contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);

  const exportar = (tipo: string) =>
    new Promise<Blob | null>((listo) => lienzo.toBlob(listo, tipo, 0.85));

  let blob = await exportar("image/webp");
  // Safari no genera WebP y devuelve PNG, que puede pesar demasiado: JPEG
  // sobre fondo blanco (no tiene transparencia).
  if (blob?.type !== "image/webp") {
    contexto.globalCompositeOperation = "destination-over";
    contexto.fillStyle = "#ffffff";
    contexto.fillRect(0, 0, lienzo.width, lienzo.height);
    blob = await exportar("image/jpeg");
  }
  imagen.close();
  if (!blob || blob.size > MAXIMO_BYTES) throw new Error("foto_muy_grande");
  return blob;
}

const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold disabled:opacity-70";

export function FotoProducto({
  id,
  nombre,
  url,
}: {
  id: string;
  nombre: string;
  url: string | null;
}) {
  const [subida, subir, subiendo] = useActionState<EstadoProducto, FormData>(
    subirFoto,
    {},
  );
  const [borrado, borrar, borrando] = useActionState<EstadoProducto, FormData>(
    eliminarFoto,
    {},
  );
  const [preparando, setPreparando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [ultima, setUltima] = useState<"subir" | "quitar" | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const ocupado = preparando || subiendo || borrando;
  const resultado = ultima === "subir" ? subida : ultima === "quitar" ? borrado : {};

  async function alElegir(archivo: File | undefined) {
    if (!archivo) return;
    setAviso("");
    setUltima(null);
    setPreparando(true);
    try {
      const datos = new FormData();
      datos.set("id", id);
      // El nombre no importa: el servidor lo ignora.
      datos.set("foto", await reducir(archivo), "foto");
      setUltima("subir");
      startTransition(() => subir(datos));
    } catch {
      setAviso("No pudimos leer esa foto. Usa un archivo JPG, PNG o WebP.");
    } finally {
      setPreparando(false);
      // Permite volver a elegir el mismo archivo.
      if (entrada.current) entrada.current.value = "";
    }
  }

  return (
    <div>
      <div className="relative mb-4 flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-gray-line bg-white">
        {url ? (
          <Image src={url} alt={`Foto de ${nombre}`} fill sizes="320px" className="object-contain" />
        ) : (
          <p className="text-gray-text">Sin foto</p>
        )}
      </div>

      <label htmlFor="foto" className="mb-1 block font-semibold">
        {url ? "Cambiar foto" : "Subir foto"}
      </label>
      <input
        ref={entrada}
        id="foto"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={ocupado}
        onChange={(e) => alElegir(e.target.files?.[0])}
        className="block min-h-11 w-full text-base file:mr-3 file:min-h-11 file:rounded-md file:border file:border-primary file:bg-white file:px-4 file:font-semibold file:text-primary"
      />

      {url && (
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            const datos = new FormData();
            datos.set("id", id);
            setAviso("");
            setUltima("quitar");
            startTransition(() => borrar(datos));
          }}
          className={`${boton} mt-3 border border-brand-red bg-white text-brand-red`}
        >
          Quitar foto
        </button>
      )}

      <p aria-live="polite" className="mt-3 font-semibold">
        {ocupado ? (
          <span className="text-gray-text">Guardando la foto…</span>
        ) : aviso || resultado.error ? (
          <span className="text-brand-red">{aviso || resultado.error}</span>
        ) : (
          <span className="text-green-800">{resultado.mensaje}</span>
        )}
      </p>
    </div>
  );
}
