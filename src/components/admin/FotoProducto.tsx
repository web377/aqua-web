"use client";

// Foto del producto: arrastrar y soltar o elegir, con vista previa. La foto
// nueva no se sube aquí: la guarda la barra de guardar del editor. Quitar la
// foto actual sí es inmediato, con confirmación.
import Image from "next/image";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { ImageUp } from "lucide-react";
import {
  eliminarFoto,
  type EstadoProducto,
} from "@/app/admin/(panel)/productos/acciones";
import { DialogoPanel } from "@/components/admin/DialogoPanel";
import {
  CALIDAD_ENVIO,
  MAXIMO_BYTES_FOTO,
  medidasReducidas,
} from "@/lib/imagenes/reduccion";

export type FotoPendiente = { blob: Blob; vista: string };

export const TIPOS_DE_FOTO = ["image/jpeg", "image/png", "image/webp"];
const NO_SE_PUDO_LEER = "No pudimos leer esa foto. Usa un archivo JPG, PNG o WebP.";

// Reduce la foto en el navegador antes de enviarla. El servidor la vuelve a
// validar y procesar de todos modos.
export async function reducir(archivo: File): Promise<Blob> {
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
  pendiente,
  ocupado,
  onElegir,
}: {
  id: string;
  nombre: string;
  url: string | null;
  pendiente: FotoPendiente | null;
  /** Mientras se guarda no se cambia la foto. */
  ocupado: boolean;
  onElegir: (foto: FotoPendiente | null) => void;
}) {
  const [borrado, borrar, borrando] = useActionState<EstadoProducto, FormData>(
    eliminarFoto,
    {},
  );
  const [preparando, setPreparando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [encima, setEncima] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const abrirDialogo = useRef<HTMLButtonElement>(null);
  const idTitulo = useId();
  const idDetalle = useId();
  const idCampo = useId();
  const bloqueado = ocupado || preparando || borrando;
  const vista = pendiente?.vista ?? url;

  // Al terminar se cierra; el resultado se anuncia debajo de la foto.
  useEffect(() => {
    dialogo.current?.close();
  }, [borrado]);

  function quitar() {
    const datos = new FormData();
    datos.set("id", id);
    setAviso("");
    startTransition(() => borrar(datos));
  }

  async function alElegir(archivo: File | undefined) {
    if (!archivo || bloqueado) return;
    setAviso("");
    if (!TIPOS_DE_FOTO.includes(archivo.type)) {
      setAviso(NO_SE_PUDO_LEER);
      return;
    }
    setPreparando(true);
    try {
      const blob = await reducir(archivo);
      onElegir({ blob, vista: URL.createObjectURL(blob) });
    } catch {
      setAviso(NO_SE_PUDO_LEER);
    } finally {
      setPreparando(false);
      // Permite volver a elegir el mismo archivo.
      if (entrada.current) entrada.current.value = "";
    }
  }

  return (
    <div>
      {/* Soltar es un atajo; con teclado se usa el campo de archivo. */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setEncima(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEncima(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setEncima(false);
          alElegir(e.dataTransfer.files[0]);
        }}
        className={`relative mb-3 flex aspect-square flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed bg-white p-4 text-center ${
          encima ? "border-primary bg-primary/[0.06]" : "border-gray-line"
        }`}
      >
        {vista ? (
          <Image
            src={vista}
            alt={pendiente ? `Vista previa de la foto de ${nombre}` : `Foto de ${nombre}`}
            fill
            sizes="320px"
            // La vista previa es un blob: local: el optimizador no puede leerla.
            unoptimized={Boolean(pendiente)}
            className="object-contain"
          />
        ) : (
          <>
            <ImageUp aria-hidden="true" strokeWidth={1.5} className="size-12 text-gray-muted" />
            <p className="font-semibold">Sin foto</p>
            <p className="text-sm text-gray-text">Arrastra una imagen aquí</p>
          </>
        )}
        {encima && vista && (
          <p className="absolute inset-x-0 bottom-0 bg-primary py-2 font-semibold text-white">
            Suelta para cambiarla
          </p>
        )}
      </div>
      <p className="mb-2 text-sm text-gray-text">
        JPG, PNG o WebP. Puedes arrastrarla al recuadro o elegirla.
      </p>

      <label htmlFor={idCampo} className="mb-1 block font-semibold">
        {url ? "Cambiar foto" : "Elegir foto"}
      </label>
      <input
        ref={entrada}
        id={idCampo}
        type="file"
        accept={TIPOS_DE_FOTO.join(",")}
        disabled={bloqueado}
        onChange={(e) => alElegir(e.target.files?.[0])}
        className="block min-h-11 w-full text-base file:mr-3 file:min-h-11 file:rounded-md file:border file:border-primary file:bg-white file:px-4 file:font-semibold file:text-primary"
      />

      {pendiente ? (
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            onElegir(null);
            entrada.current?.focus();
          }}
          className={`${boton} mt-3 border border-primary bg-white text-primary`}
        >
          Descartar foto nueva
        </button>
      ) : (
        url && (
          <button
            ref={abrirDialogo}
            type="button"
            aria-haspopup="dialog"
            disabled={bloqueado}
            onClick={() => dialogo.current?.showModal()}
            className={`${boton} mt-3 border border-brand-red bg-white text-brand-red`}
          >
            Quitar foto
          </button>
        )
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
            disabled={bloqueado}
            onClick={quitar}
            className={`${boton} bg-brand-red text-white focus-visible:outline-brand-red`}
          >
            {borrando ? "Quitando…" : "Sí, quitar foto"}
          </button>
        </div>
      </DialogoPanel>

      <p aria-live="polite" className="mt-3 font-semibold">
        {preparando ? (
          <span className="text-gray-text">Preparando la foto…</span>
        ) : aviso || borrado.error ? (
          <span className="text-brand-red">{aviso || borrado.error}</span>
        ) : pendiente ? (
          <span className="text-gray-text">Vista previa: falta guardar.</span>
        ) : (
          <span className="text-green-800">{borrado.mensaje}</span>
        )}
      </p>
    </div>
  );
}
