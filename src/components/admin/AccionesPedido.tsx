"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  cancelarPedido,
  confirmarPago,
  marcarEnviado,
  marcarEntregado,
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
    hecho: "Pago confirmado.",
    campo: null,
  },
  cancelar: {
    abrir: "Cancelar pedido",
    titulo: "¿Cancelar el pedido?",
    detalle: "El pedido pasará a cancelado. Esta acción no se puede deshacer.",
    enviar: "Sí, cancelar pedido",
    enviando: "Cancelando…",
    hecho: "Pedido cancelado.",
    campo: "Motivo (opcional)",
  },
  enviar: {
    abrir: "Marcar enviado",
    titulo: "¿Marcar como enviado?",
    detalle: "El pedido pasará a enviado. Esta acción no se puede deshacer.",
    enviar: "Sí, marcar enviado",
    enviando: "Guardando…",
    hecho: "Pedido marcado como enviado.",
    campo: "Número de guía o nota (opcional)",
  },
  entregar: {
    abrir: "Marcar entregado",
    titulo: "¿Marcar como entregado?",
    detalle: "El pedido pasará a entregado. Esta acción no se puede deshacer.",
    enviar: "Sí, marcar entregado",
    enviando: "Guardando…",
    hecho: "Pedido marcado como entregado.",
    campo: null,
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
  const [envio, enviarPedido, despachando] = useActionState(marcarEnviado, {});
  const [entrega, entregar, entregando] = useActionState(marcarEntregado, {});
  const porAccion = {
    confirmar: { estado: pago, enviar: confirmar, enviando: confirmando },
    cancelar: { estado: cancelacion, enviar: cancelar, enviando: cancelando },
    enviar: { estado: envio, enviar: enviarPedido, enviando: despachando },
    entregar: { estado: entrega, enviar: entregar, enviando: entregando },
  };
  // Un pedido pasa por varias acciones seguidas (pagar, enviar, entregar): el
  // aviso es el de la última que se envió.
  const [ultima, setUltima] = useState<AccionPedido | null>(null);
  const aviso =
    ultima && porAccion[ultima].estado.hecho ? TEXTOS[ultima].hecho : "";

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
                // Una acción en curso bloquea también las demás.
                ocupado={Object.values(porAccion).some((a) => a.enviando)}
                alEnviar={() => setUltima(accion)}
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
  alEnviar,
  estado,
  enviar,
  enviando,
}: {
  accion: AccionPedido;
  numero: string;
  ocupado: boolean;
  alEnviar: () => void;
  estado: EstadoAccion;
  enviar: (datos: FormData) => void;
  enviando: boolean;
}) {
  const texto = TEXTOS[accion];
  const dialogo = useRef<HTMLDialogElement>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  const [nota, setNota] = useState("");
  // Al volver a abrir no se muestra el error del intento anterior.
  const [visto, setVisto] = useState<EstadoAccion | null>(null);
  const idTitulo = useId();
  const idDetalle = useId();
  const idNota = useId();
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
        className={accion === "cancelar" ? secundario : primario}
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
        <form action={enviar} onSubmit={alEnviar}>
          <input type="hidden" name="numero" value={numero} />
          <h3 id={idTitulo} className="text-xl font-bold text-primary">
            {texto.titulo}
          </h3>
          <p id={idDetalle} className="mt-2">
            Pedido {numero}. {texto.detalle}
          </p>

          {texto.campo && (
            <div className="mt-4">
              <label htmlFor={idNota} className="mb-1 block text-sm font-semibold">
                {texto.campo}
              </label>
              <textarea
                id={idNota}
                name="nota"
                rows={3}
                maxLength={MAXIMO_MOTIVO}
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                className="w-full rounded-md border border-gray-muted bg-white p-3 text-base"
              />
              <p className="text-right text-sm tabular-nums text-gray-text">
                {nota.length}/{MAXIMO_MOTIVO}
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
              className={accion === "cancelar" ? peligro : primario}
            >
              {enviando ? texto.enviando : texto.enviar}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
