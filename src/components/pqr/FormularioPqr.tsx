"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTurnstile } from "@/components/turnstile/useTurnstile";
import {
  MAXIMO_MENSAJE,
  ORDEN_CAMPOS_PQR,
  TIPOS_PQR,
  validarCamposPqr,
  type CampoPqr,
} from "@/lib/pqr/validar-entrada";

const VALORES_INICIALES = {
  tipo: "",
  tipoDocumento: "CC",
  numeroDocumento: "",
  nombre: "",
  email: "",
  telefono: "",
  numeroPedido: "",
  mensaje: "",
  autorizaDatos: false,
};

type Valores = typeof VALORES_INICIALES;
type Errores = Partial<Record<CampoPqr, string>>;

const MENSAJES: Record<CampoPqr, string> = {
  tipo: "Selecciona el tipo de solicitud.",
  tipoDocumento: "Selecciona el tipo de documento.",
  numeroDocumento:
    "Escribe solo números, entre 5 y 15 dígitos. El NIT va sin dígito de verificación.",
  nombre: "Escribe tu nombre completo, entre 3 y 120 caracteres.",
  email: "Escribe un correo válido, por ejemplo nombre@correo.com.",
  telefono: "Escribe un celular de 10 dígitos.",
  numeroPedido: "Escribe el número completo, como AQ-2026-000001, o déjalo vacío.",
  mensaje: `Escribe tu mensaje, máximo ${MAXIMO_MENSAJE} caracteres.`,
  autorizaDatos: "Debes autorizar el tratamiento de tus datos para continuar.",
  turnstileToken: "Completa la verificación para continuar.",
};

const ERROR_ENVIO = "No pudimos enviar tu solicitud. Intenta de nuevo.";

// Mínimo 16 px (text-base) para que el celular no haga zoom al enfocar.
const control = "min-h-11 w-full rounded-md border bg-white px-3 text-base text-ink";
const claseControl = (error: string | undefined) =>
  `${control} ${error ? "border-brand-red" : "border-gray-muted"}`;

export function FormularioPqr() {
  const [valores, setValores] = useState<Valores>(VALORES_INICIALES);
  const [errores, setErrores] = useState<Errores>({});
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [radicado, setRadicado] = useState("");

  if (radicado) return <Confirmacion radicado={radicado} />;

  return (
    <Formulario
      {...{ valores, setValores, errores, setErrores, aviso, setAviso, enviando, setEnviando }}
      alRadicar={setRadicado}
    />
  );
}

// El radicado solo vive en memoria: no va en la URL.
function Confirmacion({ radicado }: { radicado: string }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);

  return (
    <section
      aria-live="polite"
      className="rounded-lg border border-gray-line bg-white p-4 sm:p-6"
    >
      <h2 ref={titulo} tabIndex={-1} className="text-xl font-bold text-primary">
        Recibimos tu solicitud
      </h2>
      <p className="mt-3">Tu número de radicado es:</p>
      <p className="my-2 text-2xl font-bold tabular-nums text-ink">{radicado}</p>
      <p>Guárdalo para cualquier consulta. Te responderemos al correo que escribiste.</p>
      <Link
        href="/"
        className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
      >
        Volver al inicio
      </Link>
    </section>
  );
}

function Formulario({
  valores,
  setValores,
  errores,
  setErrores,
  aviso,
  setAviso,
  enviando,
  setEnviando,
  alRadicar,
}: {
  valores: Valores;
  setValores: React.Dispatch<React.SetStateAction<Valores>>;
  errores: Errores;
  setErrores: React.Dispatch<React.SetStateAction<Errores>>;
  aviso: string;
  setAviso: (texto: string) => void;
  enviando: boolean;
  setEnviando: (valor: boolean) => void;
  alRadicar: (radicado: string) => void;
}) {
  const { contenedor, token, fallo, reiniciar } = useTurnstile();
  // Cuando Turnstile entrega el token, su error deja de tener sentido.
  const errorTurnstile = token ? undefined : errores.turnstileToken;

  function cambiar<K extends keyof Valores>(campo: K, valor: Valores[K]) {
    setValores((v) => ({ ...v, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  }

  const enfocar = (campo: string) =>
    document.getElementById(`campo-${campo}`)?.focus();

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;

    // El mismo validador que usa el servidor.
    const cuerpo = { ...valores, turnstileToken: token };
    const r = validarCamposPqr(cuerpo);
    if ("errores" in r) {
      const nuevos: Errores = {};
      for (const campo of ORDEN_CAMPOS_PQR) {
        if (r.errores[campo]) nuevos[campo] = MENSAJES[campo];
      }
      setErrores(nuevos);
      setAviso("Revisa los campos marcados.");
      const primero = ORDEN_CAMPOS_PQR.find((c) => nuevos[c]);
      if (primero) enfocar(primero);
      return;
    }

    setErrores({});
    setAviso("");
    setEnviando(true);

    let status = 0;
    let json: { radicado?: unknown; campo?: unknown } | null = null;
    try {
      const respuesta = await fetch("/api/pqr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
        cache: "no-store",
      });
      status = respuesta.status;
      json = await respuesta.json();
    } catch {
      // Sin conexión o sin cuerpo legible: se trata según el código HTTP.
    }

    if (status === 201 && typeof json?.radicado === "string") {
      setEnviando(false);
      alRadicar(json.radicado);
      return;
    }

    // Un token de Turnstile sirve una sola vez.
    reiniciar();
    setEnviando(false);

    const campo = ORDEN_CAMPOS_PQR.find((c) => c === json?.campo);
    if (status === 400 && campo) {
      setErrores({ [campo]: MENSAJES[campo] });
      setAviso("Revisa los campos marcados.");
      enfocar(campo);
    } else if (status === 403) {
      setAviso("No pudimos verificar el envío. Intenta de nuevo.");
    } else if (status === 429) {
      setAviso("Enviaste varias solicitudes seguidas. Escríbenos por WhatsApp si necesitas otra.");
    } else {
      setAviso(ERROR_ENVIO);
    }
  }

  return (
    // method="post": si se envía antes de que cargue el JavaScript, el navegador
    // no pone los datos en la URL.
    <form
      method="post"
      onSubmit={enviar}
      noValidate
      className="space-y-4 rounded-lg border border-gray-line bg-white p-4 sm:p-6"
    >
      <Campo campo="tipo" etiqueta="Tipo de solicitud" error={errores.tipo}>
        {(p) => (
          <select
            {...p}
            name="tipo"
            value={valores.tipo}
            onChange={(e) => cambiar("tipo", e.target.value)}
            className={claseControl(errores.tipo)}
          >
            <option value="">Selecciona…</option>
            {Object.entries(TIPOS_PQR).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        )}
      </Campo>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo campo="tipoDocumento" etiqueta="Tipo de documento" error={errores.tipoDocumento}>
          {(p) => (
            <select
              {...p}
              name="tipoDocumento"
              value={valores.tipoDocumento}
              onChange={(e) => cambiar("tipoDocumento", e.target.value)}
              className={claseControl(errores.tipoDocumento)}
            >
              <option value="CC">Cédula de ciudadanía</option>
              <option value="CE">Cédula de extranjería</option>
              <option value="NIT">NIT</option>
            </select>
          )}
        </Campo>
        <Campo campo="numeroDocumento" etiqueta="Número de documento" error={errores.numeroDocumento}>
          {(p) => (
            <input
              {...p}
              name="numeroDocumento"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={valores.numeroDocumento}
              onChange={(e) => cambiar("numeroDocumento", e.target.value)}
              className={claseControl(errores.numeroDocumento)}
            />
          )}
        </Campo>
        <div className="sm:col-span-2">
          <Campo campo="nombre" etiqueta="Nombre completo" error={errores.nombre}>
            {(p) => (
              <input
                {...p}
                name="nombre"
                type="text"
                autoComplete="name"
                value={valores.nombre}
                onChange={(e) => cambiar("nombre", e.target.value)}
                className={claseControl(errores.nombre)}
              />
            )}
          </Campo>
        </div>
        <Campo campo="email" etiqueta="Correo electrónico" error={errores.email}>
          {(p) => (
            <input
              {...p}
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={valores.email}
              onChange={(e) => cambiar("email", e.target.value)}
              className={claseControl(errores.email)}
            />
          )}
        </Campo>
        <Campo campo="telefono" etiqueta="Celular" ayuda="10 dígitos" error={errores.telefono}>
          {(p) => (
            <input
              {...p}
              name="telefono"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={valores.telefono}
              onChange={(e) => cambiar("telefono", e.target.value)}
              className={claseControl(errores.telefono)}
            />
          )}
        </Campo>
      </div>

      <Campo
        campo="numeroPedido"
        etiqueta="Número de pedido (opcional)"
        ayuda="Como AQ-2026-000001"
        error={errores.numeroPedido}
      >
        {(p) => (
          <input
            {...p}
            name="numeroPedido"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={valores.numeroPedido}
            onChange={(e) => cambiar("numeroPedido", e.target.value)}
            className={claseControl(errores.numeroPedido)}
          />
        )}
      </Campo>

      <Campo
        campo="mensaje"
        etiqueta="Mensaje"
        ayuda={`${valores.mensaje.length}/${MAXIMO_MENSAJE} caracteres`}
        error={errores.mensaje}
      >
        {(p) => (
          <textarea
            {...p}
            name="mensaje"
            rows={6}
            maxLength={MAXIMO_MENSAJE}
            value={valores.mensaje}
            onChange={(e) => cambiar("mensaje", e.target.value)}
            className={`${claseControl(errores.mensaje)} py-2`}
          />
        )}
      </Campo>

      <div>
        <div className="flex items-start gap-3">
          <input
            id="campo-autorizaDatos"
            type="checkbox"
            name="autorizaDatos"
            checked={valores.autorizaDatos}
            onChange={(e) => cambiar("autorizaDatos", e.target.checked)}
            aria-invalid={Boolean(errores.autorizaDatos)}
            aria-describedby={errores.autorizaDatos ? "campo-autorizaDatos-error" : undefined}
            className="mt-1 size-5 shrink-0 accent-primary"
          />
          <label htmlFor="campo-autorizaDatos" className="py-1">
            Autorizo el tratamiento de mis datos personales según la{" "}
            <Link
              href="/legal/datos"
              target="_blank"
              rel="noopener"
              className="font-semibold text-primary underline underline-offset-2 hover:no-underline"
            >
              Política de tratamiento de datos
            </Link>
            .
          </label>
        </div>
        {errores.autorizaDatos && (
          <p id="campo-autorizaDatos-error" className="mt-1 text-sm font-semibold text-brand-red">
            {errores.autorizaDatos}
          </p>
        )}
      </div>

      <div>
        <div
          id="campo-turnstileToken"
          tabIndex={-1}
          aria-describedby={errorTurnstile ? "campo-turnstileToken-error" : undefined}
          className="min-h-[65px]"
        >
          <div ref={contenedor} />
        </div>
        {fallo && (
          <p className="mt-1 text-sm font-semibold text-brand-red">
            No pudimos cargar la verificación. Recarga la página e intenta de nuevo.
          </p>
        )}
        {errorTurnstile && (
          <p id="campo-turnstileToken-error" className="mt-1 text-sm font-semibold text-brand-red">
            {errorTurnstile}
          </p>
        )}
      </div>

      {/* La región existe siempre para que el aviso se anuncie. */}
      <p aria-live="polite" className="font-semibold text-brand-red">
        {aviso}
      </p>

      <button
        type="submit"
        disabled={enviando}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-80"
      >
        {enviando ? "Enviando…" : "Enviar solicitud"}
      </button>
    </form>
  );
}

function Campo({
  campo,
  etiqueta,
  ayuda,
  error,
  children,
}: {
  campo: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}) {
  const id = `campo-${campo}`;
  const describedby =
    [ayuda ? `${id}-ayuda` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") ||
    undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold text-ink">
        {etiqueta}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedby })}
      {ayuda && (
        <p id={`${id}-ayuda`} className="mt-1 text-sm tabular-nums text-gray-text">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-brand-red">
          {error}
        </p>
      )}
    </div>
  );
}
