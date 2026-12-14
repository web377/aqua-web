"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { enviarARibi, reenviarARibi } from "@/app/admin/(panel)/pedidos/acciones";
import { DialogoPanel } from "@/components/admin/DialogoPanel";
import { formatFechaHora } from "@/lib/format";
import type { RibiDePedido } from "@/lib/ribi/envio-pedido";
import { INTERRUMPIDO } from "@/lib/ribi/envoltura";

const ESTADOS = {
  pendiente: "Pendiente de envío",
  enviando: "Enviando",
  enviado: "Enviado",
  error: "Error de envío",
};

const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-70";

export function BloqueRibi({
  numero,
  ribi,
  activo,
}: {
  numero: string;
  ribi: RibiDePedido | null;
  activo: boolean;
}) {
  const [primero, enviar, enviandoPrimero] = useActionState(enviarARibi, {});
  const [estado, reenviar, enviando] = useActionState(reenviarARibi, {});
  const [revisado, setRevisado] = useState(false);
  const [faltaRevisar, setFaltaRevisar] = useState(false);
  const casilla = useRef<HTMLInputElement>(null);
  const idCasilla = useId();
  const actual = ribi?.ribi_estado ?? null;
  // Con número de Ribi no se reenvía: duplicaría el pedido.
  const reenviable = actual === "error" && !ribi?.ribi_numero;
  const interrumpido = ribi?.ribi_ultimo_error === INTERRUMPIDO;
  const aviso = estado.error ?? primero.error;
  const dialogo = useRef<HTMLDialogElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const idTitulo = useId();
  const idDetalle = useId();

  useEffect(() => {
    dialogo.current?.close();
  }, [estado]);

  function confirmar() {
    if (interrumpido && !revisado) {
      setFaltaRevisar(true);
      casilla.current?.focus();
      return;
    }
    const datos = new FormData();
    datos.set("numero", numero);
    if (revisado) datos.set("revisado", "si");
    startTransition(() => reenviar(datos));
  }

  return (
    <section
      aria-labelledby="titulo-ribi"
      className="rounded-2xl border border-gray-line bg-white p-5 shadow-suave"
    >
      <h2 id="titulo-ribi" className="acento mb-4 text-lg font-bold text-primary">
        Ribi
      </h2>
      {ribi === null ? (
        <p className="text-gray-text">No pudimos consultar Ribi. Recarga la página.</p>
      ) : (
        <>
          <p className="font-semibold">
            {actual ? ESTADOS[actual] : "Sin enviar: se activa al confirmar el pago."}
          </p>
          {ribi.ribi_numero && <p className="tabular-nums">Número en Ribi: {ribi.ribi_numero}</p>}
          {ribi.ribi_intentos > 0 && (
            <p className="tabular-nums">Intentos: {ribi.ribi_intentos}</p>
          )}
          {ribi.ribi_ultimo_error && (
            <p className="break-words">Último error: {ribi.ribi_ultimo_error}</p>
          )}
          {actual === "error" && interrumpido && (
            <p className="mt-1 font-semibold text-amber-800">
              Verifica en Ribi si el pedido WEB {numero} ya existe antes de reenviar.
            </p>
          )}
          {actual === "error" && ribi.ribi_numero && (
            <p className="mt-1 font-semibold text-amber-800">
              Ribi ya tiene este pedido: revísalo y corrígelo allí. No se puede reenviar.
            </p>
          )}
          {ribi.ribi_ultimo_error?.includes("(ambiguo)") && (
            <p className="mt-1 font-semibold text-amber-800">
              Revisa en Ribi que el pedido no exista antes de volver a enviarlo.
            </p>
          )}
          {ribi.ribi_actualizado_en && (
            <p className="text-sm text-gray-text">
              Actualizado el {formatFechaHora(ribi.ribi_actualizado_en)}
            </p>
          )}
        </>
      )}

      {!activo && actual !== "enviado" && (
        <p className="mt-3 text-sm text-gray-text">Integración en pruebas</p>
      )}
      {activo && actual === "pendiente" && (
        <form action={enviar} className="mt-4">
          <input type="hidden" name="numero" value={numero} />
          <button
            type="submit"
            disabled={enviandoPrimero}
            className={`${boton} w-full bg-primary text-white focus-visible:outline-primary`}
          >
            {enviandoPrimero ? "Enviando…" : "Enviar a Ribi"}
          </button>
        </form>
      )}
      {activo && reenviable && (
        <button
          ref={disparador}
          type="button"
          aria-haspopup="dialog"
          disabled={enviando}
          onClick={() => dialogo.current?.showModal()}
          className={`${boton} mt-4 w-full bg-primary text-white focus-visible:outline-primary`}
        >
          {enviando ? "Enviando…" : "Reenviar a Ribi"}
        </button>
      )}
      {/* Fuera del condicional: sigue montado cuando el botón desaparece. */}
      <DialogoPanel
        ref={dialogo}
        idTitulo={idTitulo}
        idDetalle={idDetalle}
        bloqueado={enviando}
        alCerrar={() => {
          // Cada reenvío se confirma de nuevo.
          setRevisado(false);
          setFaltaRevisar(false);
          disparador.current?.focus();
        }}
      >
        <h3 id={idTitulo} className="text-xl font-bold text-primary">
          ¿Reenviar a Ribi?
        </h3>
        <p id={idDetalle} className="mt-2">
          Se creará el pedido {numero} en Ribi. Antes revisa en Ribi que no exista, para no
          duplicarlo.
        </p>
        {interrumpido && (
          <div className="mt-3">
            <label htmlFor={idCasilla} className="flex min-h-11 items-center gap-3 font-semibold">
              <input
                ref={casilla}
                id={idCasilla}
                type="checkbox"
                checked={revisado}
                onChange={(e) => {
                  setRevisado(e.target.checked);
                  setFaltaRevisar(false);
                }}
                aria-invalid={faltaRevisar || undefined}
                aria-describedby={faltaRevisar ? `${idCasilla}-error` : undefined}
                className="size-5 shrink-0 accent-primary"
              />
              Revisé en Ribi y el pedido WEB {numero} no existe.
            </label>
            {faltaRevisar && (
              <p id={`${idCasilla}-error`} className="font-semibold text-brand-red">
                Confirma que lo revisaste para reenviar.
              </p>
            )}
          </div>
        )}
        <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={enviando}
            onClick={() => dialogo.current?.close()}
            className={`${boton} border border-primary bg-white text-primary`}
          >
            Volver
          </button>
          <button
            type="button"
            disabled={enviando}
            onClick={confirmar}
            className={`${boton} bg-primary text-white focus-visible:outline-primary`}
          >
            {enviando ? "Enviando…" : "Sí, reenviar"}
          </button>
        </div>
      </DialogoPanel>
      <p aria-live="polite" className="mt-2 font-semibold">
        {aviso && <span className="text-brand-red">{aviso}</span>}
        {(estado.hecho || primero.hecho) && (
          <span className="text-green-800">Pedido enviado a Ribi.</span>
        )}
      </p>
    </section>
  );
}
