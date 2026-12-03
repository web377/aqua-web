"use client";

// Botón que abre un diálogo de confirmación. <dialog> modal: atrapa el foco y
// cierra con Escape; al cerrar, el foco vuelve al botón.
import { unstable_rethrow } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import type { ResultadoCuenta } from "@/app/(tienda)/cuenta/acciones";
import { botonPeligro, botonSecundario } from "./campos";

export function DialogoConfirmacion({
  abrir,
  nombreAccesible,
  titulo,
  detalle,
  confirmar,
  enviando: textoEnviando,
  accion,
}: {
  abrir: string;
  /** Cuando hay varios botones iguales, dice a cuál se refiere cada uno. */
  nombreAccesible?: string;
  titulo: string;
  detalle: string;
  confirmar: string;
  enviando: string;
  accion: () => Promise<ResultadoCuenta>;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState("");
  const [enviando, iniciar] = useTransition();
  const idTitulo = useId();
  const idDetalle = useId();

  function ejecutar() {
    setError("");
    iniciar(async () => {
      try {
        const r = await accion();
        if (r.ok) dialogo.current?.close();
        else setError(r.error ?? "");
      } catch (e) {
        unstable_rethrow(e);
        setError("No pudimos completar la acción. Intenta de nuevo.");
      }
    });
  }

  return (
    <>
      <button
        ref={boton}
        type="button"
        aria-haspopup="dialog"
        aria-label={nombreAccesible}
        onClick={() => {
          setError("");
          dialogo.current?.showModal();
        }}
        className={botonSecundario}
      >
        {abrir}
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby={idTitulo}
        aria-describedby={idDetalle}
        // Mientras se guarda no se cierra con Escape.
        onCancel={(e) => {
          if (enviando) e.preventDefault();
        }}
        onClose={() => boton.current?.focus()}
        className="m-auto w-[calc(100%-2rem)] max-w-md overscroll-contain rounded-2xl bg-white p-6 text-ink shadow-suave backdrop:bg-ink/50"
      >
        <h2 id={idTitulo} className="text-xl font-bold text-primary">
          {titulo}
        </h2>
        <p id={idDetalle} className="mt-2">
          {detalle}
        </p>
        <p aria-live="polite" className="mt-3 font-semibold text-brand-red">
          {error}
        </p>
        <div className="mt-3 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={enviando}
            onClick={() => dialogo.current?.close()}
            className={botonSecundario}
          >
            No, volver
          </button>
          <button type="button" disabled={enviando} onClick={ejecutar} className={botonPeligro}>
            {enviando ? textoEnviando : confirmar}
          </button>
        </div>
      </dialog>
    </>
  );
}
