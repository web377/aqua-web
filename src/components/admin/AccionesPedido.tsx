"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  cancelarPedido,
  confirmarPago,
  type EstadoAccion,
} from "@/app/admin/(panel)/pedidos/acciones";
import { MAXIMO_MOTIVO, type AccionPedido } from "@/lib/admin/estado-pedido";

const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-70";
const primario = `${boton} bg-primary text-white focus-visible:outline-primary`;
const secundario = `${boton} border border-primary bg-white text-primary`;
const peligro = `${boton} bg-brand-red text-white focus-visible:outline-brand-red`;

const TEXTOS = {
  confirmar: {
    abrir: "Confirmar pago",
    titulo: "¿Confirmar el pago?",
    detalle: "El pedido pasará a pagado. Esta acción no se puede deshacer.",
    enviar: "Sí, confirmar pago",
    enviando: "Confirmando…",
  },
  cancelar: {
    abrir: "Cancelar pedido",
    titulo: "¿Cancelar el pedido?",
    detalle: "El pedido pasará a cancelado. Esta acción no se puede deshacer.",
    enviar: "Sí, cancelar pedido",
    enviando: "Cancelando…",
  },
} as const;

/**
 * Se renderiza siempre, aunque el pedido ya no admita acciones: así el aviso de
 * éxito sobrevive a la revalidación que quita los botones.
 */
export function AccionesPedido({
  numero,
  acciones,
}: {
  numero: string;
  acciones: AccionPedido[];
}) {
  const [pago, confirmar, confirmando] = useActionState(confirmarPago, {});
  const [cancelacion, cancelar, cancelando] = useActionState(cancelarPedido, {});
  const porAccion = {
    confirmar: { estado: pago, enviar: confirmar, enviando: confirmando },
    cancelar: { estado: cancelacion, enviar: cancelar, enviando: cancelando },
  };
  const aviso = pago.hecho
    ? "Pago confirmado."
    : cancelacion.hecho
      ? "Pedido cancelado."
      : "";

  return (
    <div>
      <p aria-live="polite" className="font-semibold text-green-800">
        {aviso}
      </p>
      {acciones.length > 0 && (
        <section
          aria-labelledby="titulo-acciones"
          className="rounded-2xl border border-gray-line bg-white p-5 shadow-suave"
        >
          <h2 id="titulo-acciones" className="mb-4 text-lg font-bold text-primary">
            Acciones
          </h2>
          <div className="flex flex-col gap-3">
            {acciones.map((accion) => (
              <Accion
                key={accion}
                accion={accion}
                numero={numero}
                // Una acción en curso bloquea también la otra.
                ocupado={confirmando || cancelando}
                {...porAccion[accion]}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// Botón y diálogo propio de confirmación (<dialog> modal: atrapa el foco, cierra
// con Escape y devuelve el foco al botón).
function Accion({
  accion,
  numero,
  ocupado,
  estado,
  enviar,
  enviando,
}: {
  accion: AccionPedido;
  numero: string;
  ocupado: boolean;
  estado: EstadoAccion;
  enviar: (datos: FormData) => void;
  enviando: boolean;
}) {
  const texto = TEXTOS[accion];
  const dialogo = useRef<HTMLDialogElement>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  const [motivo, setMotivo] = useState("");
  // Al volver a abrir no se muestra el error del intento anterior.
  const [visto, setVisto] = useState<EstadoAccion | null>(null);
  const idTitulo = useId();
  const idDetalle = useId();
  const idMotivo = useId();
  const error = estado !== visto ? estado.error : undefined;

  useEffect(() => {
    if (estado.hecho) dialogo.current?.close();
  }, [estado]);

  return (
    <>
      <button
        ref={abrir}
        type="button"
        aria-haspopup="dialog"
        disabled={ocupado}
        onClick={() => {
          setVisto(estado);
          dialogo.current?.showModal();
        }}
        className={accion === "confirmar" ? primario : secundario}
      >
        {texto.abrir}
      </button>

      <dialog
        ref={dialogo}
        aria-labelledby={idTitulo}
        aria-describedby={idDetalle}
        // Mientras se guarda no se cierra con Escape.
        onCancel={(e) => {
          if (enviando) e.preventDefault();
        }}
        onClose={() => abrir.current?.focus()}
        className="m-auto w-[calc(100%-2rem)] max-w-md overscroll-contain rounded-2xl bg-white p-6 text-ink shadow-suave backdrop:bg-ink/50"
      >
        <form action={enviar}>
          <input type="hidden" name="numero" value={numero} />
          <h3 id={idTitulo} className="text-xl font-bold text-primary">
            {texto.titulo}
          </h3>
          <p id={idDetalle} className="mt-2">
            Pedido {numero}. {texto.detalle}
          </p>

          {accion === "cancelar" && (
            <div className="mt-4">
              <label htmlFor={idMotivo} className="mb-1 block text-sm font-semibold">
                Motivo (opcional)
              </label>
              <textarea
                id={idMotivo}
                name="motivo"
                rows={3}
                maxLength={MAXIMO_MOTIVO}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full rounded-md border border-gray-muted bg-white p-3 text-base"
              />
              <p className="text-right text-sm tabular-nums text-gray-text">
                {motivo.length}/{MAXIMO_MOTIVO}
              </p>
            </div>
          )}

          <p aria-live="polite" className="mt-3 font-semibold text-brand-red">
            {error}
          </p>

          <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={enviando}
              onClick={() => dialogo.current?.close()}
              className={secundario}
            >
              Volver
            </button>
            <button
              type="submit"
              disabled={ocupado}
              className={accion === "confirmar" ? primario : peligro}
            >
              {enviando ? texto.enviando : texto.enviar}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
