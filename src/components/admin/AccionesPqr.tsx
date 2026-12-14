"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  cerrarPqr,
  responderPqr,
  tramitarPqr,
  type EstadoAccionPqr,
} from "@/app/admin/(panel)/pqr/acciones";
import { DialogoPanel } from "@/components/admin/DialogoPanel";
import { MAXIMO_RESPUESTA, type AccionPqr } from "@/lib/admin/estado-pqr";

const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-70";
const primario = `${boton} bg-primary text-white focus-visible:outline-primary`;
const secundario = `${boton} border border-primary bg-white text-primary`;

const TEXTOS = {
  responder: {
    abrir: "Responder",
    titulo: "Responder la PQR",
    detalle: "La respuesta se guarda y se envía por correo. No se puede cambiar.",
    enviar: "Enviar respuesta",
    enviando: "Enviando…",
    hecho: "¡Listo! Respuesta guardada. Sale por correo al cliente.",
  },
  tramitar: {
    abrir: "Marcar en trámite",
    titulo: "¿Marcar en trámite?",
    detalle: "La solicitud pasará a en trámite.",
    enviar: "Sí, marcar en trámite",
    enviando: "Guardando…",
    hecho: "Listo, la PQR quedó en trámite.",
  },
  cerrar: {
    abrir: "Cerrar PQR",
    titulo: "¿Cerrar la PQR?",
    detalle: "La solicitud quedará cerrada. Esta acción no se puede deshacer.",
    enviar: "Sí, cerrar",
    enviando: "Cerrando…",
    hecho: "¡Listo! PQR cerrada.",
  },
} as const;

/**
 * Se renderiza siempre, aunque la PQR ya no admita acciones: así el aviso de
 * éxito sobrevive a la revalidación que quita los botones.
 */
export function AccionesPqr({
  radicado,
  acciones,
}: {
  radicado: string;
  acciones: AccionPqr[];
}) {
  const [respuesta, responder, respondiendo] = useActionState(responderPqr, {});
  const [tramite, tramitar, tramitando] = useActionState(tramitarPqr, {});
  const [cierre, cerrar, cerrando] = useActionState(cerrarPqr, {});
  const porAccion = {
    responder: { estado: respuesta, enviar: responder, enviando: respondiendo },
    tramitar: { estado: tramite, enviar: tramitar, enviando: tramitando },
    cerrar: { estado: cierre, enviar: cerrar, enviando: cerrando },
  };
  const [ultima, setUltima] = useState<AccionPqr | null>(null);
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
          <h2 id="titulo-acciones" className="acento mb-4 text-lg font-bold text-primary">
            Acciones
          </h2>
          <div className="flex flex-col gap-3">
            {acciones.map((accion) => (
              <Accion
                key={accion}
                accion={accion}
                radicado={radicado}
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

function Accion({
  accion,
  radicado,
  ocupado,
  alEnviar,
  estado,
  enviar,
  enviando,
}: {
  accion: AccionPqr;
  radicado: string;
  ocupado: boolean;
  alEnviar: () => void;
  estado: EstadoAccionPqr;
  enviar: (datos: FormData) => void;
  enviando: boolean;
}) {
  const texto = TEXTOS[accion];
  const dialogo = useRef<HTMLDialogElement>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  // Controlado: lo escrito se conserva si el envío falla.
  const [respuesta, setRespuesta] = useState("");
  // Al volver a abrir no se muestra el error del intento anterior.
  const [visto, setVisto] = useState<EstadoAccionPqr | null>(null);
  const idTitulo = useId();
  const idDetalle = useId();
  const idRespuesta = useId();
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
        className={accion === "tramitar" ? secundario : primario}
      >
        {texto.abrir}
      </button>

      <DialogoPanel
        ref={dialogo}
        idTitulo={idTitulo}
        idDetalle={idDetalle}
        bloqueado={enviando}
        alCerrar={() => abrir.current?.focus()}
      >
        <form action={enviar} onSubmit={alEnviar}>
          <input type="hidden" name="radicado" value={radicado} />
          <h3 id={idTitulo} className="text-xl font-bold text-primary">
            {texto.titulo}
          </h3>
          <p id={idDetalle} className="mt-2">
            {radicado}. {texto.detalle}
          </p>

          {accion === "responder" && (
            <div className="mt-4">
              <label htmlFor={idRespuesta} className="mb-1 block text-sm font-semibold">
                Respuesta
              </label>
              <textarea
                id={idRespuesta}
                name="respuesta"
                rows={7}
                required
                maxLength={MAXIMO_RESPUESTA}
                value={respuesta}
                onChange={(e) => setRespuesta(e.target.value)}
                className="w-full rounded-md border border-gray-muted bg-white p-3 text-base"
              />
              <p className="text-right text-sm tabular-nums text-gray-text">
                {respuesta.length}/{MAXIMO_RESPUESTA}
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
            <button type="submit" disabled={ocupado} className={primario}>
              {enviando ? texto.enviando : texto.enviar}
            </button>
          </div>
        </form>
      </DialogoPanel>
    </>
  );
}
