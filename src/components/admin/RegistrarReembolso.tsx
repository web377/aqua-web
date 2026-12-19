"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { registrarReembolso } from "@/app/admin/(panel)/pedidos/acciones";
import { DialogoPanel } from "@/components/admin/DialogoPanel";
import {
  MAXIMO_NOTA_REEMBOLSO,
  MEDIOS_REEMBOLSO,
  leerMontoCop,
  nombreDeMedio,
  validarReembolso,
  type CampoReembolso,
} from "@/lib/admin/reembolso";
import { formatCOP } from "@/lib/format";

const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-70";
const primario = `${boton} bg-primary text-white focus-visible:outline-primary`;
const secundario = `${boton} border border-primary bg-white text-primary`;
const campo = "min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base";
const etiqueta = "mb-1 block text-sm font-semibold";

const TEXTO_FIJO =
  "Esto solo lo registra en el panel. El dinero se devuelve desde Mercado Pago, Bold o el medio que usaste.";

// Botón y diálogo en dos pasos: datos y confirmación con el monto. Solo anota
// el reembolso: la validación final la hace registrar_reembolso en la base.
export function RegistrarReembolso({
  numero,
  estado,
  saldoCop,
  deshabilitado,
}: {
  numero: string;
  /** Estado del pedido en la base (para la misma validación que hace el servidor). */
  estado: string;
  saldoCop: number;
  deshabilitado: boolean;
}) {
  const [resultado, enviar, enviando] = useActionState(registrarReembolso, {});
  const dialogo = useRef<HTMLDialogElement>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  const [paso, setPaso] = useState<"datos" | "confirmar">("datos");
  const [tipo, setTipo] = useState("total");
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState("");
  const [nota, setNota] = useState("");
  const [errores, setErrores] = useState<Partial<Record<CampoReembolso, string>>>({});
  const [vistoEnServidor, setVistoEnServidor] = useState<unknown>(null);
  const idTitulo = useId();
  const idDetalle = useId();
  const id = useId();

  const campos = { tipo: `${id}-tipo`, monto: `${id}-monto`, medio: `${id}-medio`, nota: `${id}-nota` };

  // Respuesta del servidor: un error vuelve al paso de datos; éxito cierra el diálogo.
  useEffect(() => {
    if (resultado === vistoEnServidor) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reacciona a la respuesta de la acción
    setVistoEnServidor(resultado);
    if (resultado.hecho) {
      dialogo.current?.close();
      setPaso("datos");
      setMonto("");
      setNota("");
      setTipo("total");
      setMedio("");
    } else if (resultado.errores) {
      setErrores(resultado.errores);
      setPaso("datos");
    }
  }, [resultado, vistoEnServidor]);

  // Foco en el primer campo con error.
  useEffect(() => {
    if (paso !== "datos") return;
    const primero = (["tipo", "monto", "medio", "nota"] as const).find((c) => errores[c]);
    if (primero) document.getElementById(campos[primero])?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errores, paso]);

  const montoCop = tipo === "total" ? saldoCop : leerMontoCop(monto);

  function continuar() {
    const v = validarReembolso({ estado, saldoCop, tipo, monto, medio, nota });
    if (!v.ok) {
      setErrores(v.errores);
      return;
    }
    setErrores({});
    setPaso("confirmar");
  }

  const errorCampo = (c: CampoReembolso) =>
    errores[c] ? (
      <p id={`${campos[c as keyof typeof campos]}-error`} className="mt-1 text-sm font-semibold text-brand-red">
        {errores[c]}
      </p>
    ) : null;
  const describe = (c: keyof typeof campos) => (errores[c] ? `${campos[c]}-error` : undefined);

  return (
    <>
      <button
        ref={abrir}
        type="button"
        aria-haspopup="dialog"
        disabled={deshabilitado}
        onClick={() => {
          setErrores({});
          setPaso("datos");
          dialogo.current?.showModal();
        }}
        className={secundario}
      >
        Registrar reembolso
      </button>

      <DialogoPanel
        ref={dialogo}
        idTitulo={idTitulo}
        idDetalle={idDetalle}
        bloqueado={enviando}
        alCerrar={() => abrir.current?.focus()}
      >
        <form
          action={enviar}
          noValidate
          onSubmit={(e) => {
            // El primer paso solo valida y avanza; el segundo envía.
            if (paso === "datos") {
              e.preventDefault();
              continuar();
            }
          }}
        >
          <input type="hidden" name="numero" value={numero} />
          <h3 id={idTitulo} className="text-xl font-bold text-primary">
            {paso === "datos" ? "Registrar reembolso" : "¿Registrar este reembolso?"}
          </h3>

          {paso === "datos" ? (
            <div className="mt-2 space-y-4">
              <p id={idDetalle}>
                Pedido {numero}. Saldo por devolver: <strong>{formatCOP(saldoCop)}</strong>.
              </p>

              <div>
                <label htmlFor={campos.tipo} className={etiqueta}>
                  Tipo
                </label>
                <select
                  id={campos.tipo}
                  name="tipo"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value)}
                  aria-invalid={errores.tipo ? true : undefined}
                  aria-describedby={describe("tipo")}
                  className={campo}
                >
                  <option value="total">Total ({formatCOP(saldoCop)})</option>
                  <option value="parcial">Parcial</option>
                </select>
                {errorCampo("tipo")}
              </div>

              {tipo === "parcial" && (
                <div>
                  <label htmlFor={campos.monto} className={etiqueta}>
                    Monto en pesos
                  </label>
                  <input
                    id={campos.monto}
                    name="monto"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    aria-invalid={errores.monto ? true : undefined}
                    aria-describedby={`${campos.monto}-ayuda${errores.monto ? ` ${campos.monto}-error` : ""}`}
                    className={`${campo} tabular-nums`}
                  />
                  <p id={`${campos.monto}-ayuda`} className="mt-1 text-sm text-gray-text">
                    Saldo disponible: {formatCOP(saldoCop)}. El monto debe ser menor.
                  </p>
                  {errorCampo("monto")}
                </div>
              )}

              <div>
                <label htmlFor={campos.medio} className={etiqueta}>
                  Medio por el que se devolvió
                </label>
                <select
                  id={campos.medio}
                  name="medio"
                  value={medio}
                  onChange={(e) => setMedio(e.target.value)}
                  aria-invalid={errores.medio ? true : undefined}
                  aria-describedby={describe("medio")}
                  className={campo}
                >
                  <option value="">Elige un medio</option>
                  {MEDIOS_REEMBOLSO.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))}
                </select>
                {errorCampo("medio")}
              </div>

              <div>
                <label htmlFor={campos.nota} className={etiqueta}>
                  Nota (opcional)
                </label>
                <textarea
                  id={campos.nota}
                  name="nota"
                  rows={3}
                  maxLength={MAXIMO_NOTA_REEMBOLSO}
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  aria-invalid={errores.nota ? true : undefined}
                  aria-describedby={describe("nota")}
                  className="w-full rounded-md border border-gray-muted bg-white p-3 text-base"
                />
                <p className="text-right text-sm tabular-nums text-gray-text">
                  {nota.length}/{MAXIMO_NOTA_REEMBOLSO}
                </p>
                {errorCampo("nota")}
              </div>

              <p aria-live="polite" className="font-semibold text-brand-red">
                {errores.general}
              </p>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => dialogo.current?.close()} className={secundario}>
                  Volver
                </button>
                <button type="submit" className={primario}>
                  Continuar
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 space-y-4">
              {/* Los valores viajan ocultos: el formulario del primer paso ya no está. */}
              <input type="hidden" name="tipo" value={tipo} />
              <input type="hidden" name="monto" value={tipo === "parcial" ? monto : ""} />
              <input type="hidden" name="medio" value={medio} />
              <input type="hidden" name="nota" value={nota} />

              <p id={idDetalle}>
                Vas a registrar un reembolso {tipo === "total" ? "total" : "parcial"} de{" "}
                <strong className="tabular-nums">{montoCop === null ? "—" : formatCOP(montoCop)}</strong>{" "}
                del pedido {numero}, devuelto por {nombreDeMedio(medio)}.
              </p>
              {tipo === "total" && (
                <p className="text-sm text-gray-text">
                  Si el pedido no está entregado, quedará cancelado.
                </p>
              )}
              {nota.trim() && <p className="break-words text-sm">Nota: {nota.trim()}</p>}

              <p className="rounded-md bg-amber-100 p-3 font-semibold text-amber-900">{TEXTO_FIJO}</p>

              <p aria-live="polite" className="font-semibold text-brand-red">
                {errores.general}
              </p>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={enviando}
                  onClick={() => setPaso("datos")}
                  className={secundario}
                >
                  Volver
                </button>
                <button type="submit" disabled={enviando} className={primario}>
                  {enviando ? "Registrando…" : "Registrar reembolso"}
                </button>
              </div>
            </div>
          )}
        </form>
      </DialogoPanel>
    </>
  );
}
