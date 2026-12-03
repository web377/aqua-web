"use client";

import Image from "next/image";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  eliminarFoto,
  subirFoto,
  type EstadoProducto,
} from "@/app/admin/(panel)/productos/acciones";
import { DialogoPanel } from "@/components/admin/DialogoPanel";
import {
  CALIDAD_ENVIO,
  MAXIMO_BYTES_FOTO,
  medidasReducidas,
} from "@/lib/imagenes/reduccion";

// Reduce la foto en el navegador antes de enviarla. El servidor la vuelve a
// validar y procesar de todos modos.
async function reducir(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo, {
    imageOrientation: "from-image",
  });
  const { ancho, alto } = medidasReducidas(imagen.width, imagen.height);
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext("2d");
  if (!contexto) throw new Error("sin_canvas");
  // JPEG no tiene transparencia: sin fondo blanco quedaría negra.
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(0, 0, ancho, alto);
  contexto.drawImage(imagen, 0, 0, ancho, alto);
  imagen.close();

  const blob = await new Promise<Blob | null>((listo) =>
    lienzo.toBlob(listo, "image/jpeg", CALIDAD_ENVIO),
  );
  if (!blob || blob.size > MAXIMO_BYTES_FOTO) throw new Error("foto_muy_grande");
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
  const dialogo = useRef<HTMLDialogElement>(null);
  const abrirDialogo = useRef<HTMLButtonElement>(null);
  const idTitulo = useId();
  const idDetalle = useId();
  const ocupado = preparando || subiendo || borrando;
  const resultado = ultima === "subir" ? subida : ultima === "quitar" ? borrado : {};

  // Al terminar se cierra; el resultado se anuncia debajo de la foto.
  useEffect(() => {
    dialogo.current?.close();
  }, [borrado]);

  function quitar() {
    const datos = new FormData();
    datos.set("id", id);
    setAviso("");
    setUltima("quitar");
    startTransition(() => borrar(datos));
  }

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
          ref={abrirDialogo}
          type="button"
          aria-haspopup="dialog"
          disabled={ocupado}
          onClick={() => dialogo.current?.showModal()}
          className={`${boton} mt-3 border border-brand-red bg-white text-brand-red`}
        >
          Quitar foto
        </button>
      )}

      {/* Fuera del condicional: sigue montado cuando la foto desaparece. */}
      <DialogoPanel
        ref={dialogo}
        idTitulo={idTitulo}
        idDetalle={idDetalle}
        bloqueado={borrando}
        // Si la foto ya no está, el botón tampoco: el foco va al campo.
        alCerrar={() => (abrirDialogo.current ?? entrada.current)?.focus()}
      >
        <h3 id={idTitulo} className="text-xl font-bold text-primary">
          ¿Quitar la foto?
        </h3>
        <p id={idDetalle} className="mt-2">
          La foto de {nombre} se borrará. Esta acción no se puede deshacer.
        </p>
        <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={borrando}
            onClick={() => dialogo.current?.close()}
            className={`${boton} border border-primary bg-white text-primary`}
          >
            Volver
          </button>
          <button
            type="button"
            disabled={ocupado}
            onClick={quitar}
            className={`${boton} bg-brand-red text-white focus-visible:outline-brand-red`}
          >
            {borrando ? "Quitando…" : "Sí, quitar foto"}
          </button>
        </div>
      </DialogoPanel>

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
