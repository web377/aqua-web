"use client";

import { useEffect, useRef, useState } from "react";
import { useTurnstile } from "@/components/turnstile/useTurnstile";
import {
  ORDEN_CAMPOS_CONSULTA,
  validarConsulta,
  type CampoConsulta,
  type ResumenPedido,
} from "@/lib/pedidos/consulta";

type Errores = Partial<Record<CampoConsulta, string>>;

const MENSAJES: Record<CampoConsulta, string> = {
  numero: "Escribe el número completo, como AQ-2026-000001.",
  email: "Escribe un correo válido, por ejemplo nombre@correo.com.",
  turnstileToken: "Completa la verificación para continuar.",
};

const NO_ENCONTRADO = "No encontramos un pedido con esos datos";

// Mínimo 16 px (text-base) para que el celular no haga zoom al enfocar.
const control = "min-h-11 w-full rounded-md border bg-white px-3 text-base text-ink";
const claseControl = (error: string | undefined) =>
  `${control} ${error ? "border-brand-red" : "border-gray-muted"}`;
const claseError = "mt-1 text-sm font-semibold text-brand-red";

// Los datos viven solo en memoria y viajan en el cuerpo de un POST: nunca en la URL.
export function FormularioConsulta() {
  const [numero, setNumero] = useState("");
  const [email, setEmail] = useState("");
  const [errores, setErrores] = useState<Errores>({});
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [pedido, setPedido] = useState<ResumenPedido | null>(null);
  const { contenedor, token, fallo, reiniciar } = useTurnstile();
  // Cuando Turnstile entrega el token, su error deja de tener sentido.
  const errorTurnstile = token ? undefined : errores.turnstileToken;

  const enfocar = (campo: string) =>
    document.getElementById(`campo-${campo}`)?.focus();

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setPedido(null);

    // El mismo validador que usa el servidor.
    const cuerpo = { numero, email, turnstileToken: token };
    const r = validarConsulta(cuerpo);
    if ("errores" in r) {
      const nuevos: Errores = {};
      for (const campo of ORDEN_CAMPOS_CONSULTA) {
        if (r.errores[campo]) nuevos[campo] = MENSAJES[campo];
      }
      setErrores(nuevos);
      setAviso("Revisa los campos marcados.");
      const primero = ORDEN_CAMPOS_CONSULTA.find((c) => nuevos[c]);
      if (primero) enfocar(primero);
      return;
    }

    setErrores({});
    setAviso("");
    setEnviando(true);

    let status = 0;
    let json: { pedido?: ResumenPedido } | null = null;
    try {
      const respuesta = await fetch("/api/pedidos/consulta", {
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

    // Un token de Turnstile sirve una sola vez, también si la consulta salió bien.
    reiniciar();
    setEnviando(false);

    if (status === 200 && json?.pedido) setPedido(json.pedido);
    else if (status === 404) setAviso(NO_ENCONTRADO);
    else if (status === 403) setAviso("No pudimos verificar el envío. Intenta de nuevo.");
    else setAviso("No pudimos consultar tu pedido. Intenta de nuevo.");
  }

  return (
    <div className="space-y-6">
      {/* method="post": si se envía antes de que cargue el JavaScript, el
          navegador no pone los datos en la URL. */}
      <form
        method="post"
        onSubmit={enviar}
        noValidate
        className="space-y-4 rounded-lg border border-gray-line bg-white p-4 sm:p-6"
      >
        <div>
          <label htmlFor="campo-numero" className="mb-1 block font-semibold text-ink">
            Número de pedido
          </label>
          <input
            id="campo-numero"
            name="numero"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={numero}
            onChange={(e) => {
              setNumero(e.target.value);
              setErrores((x) => ({ ...x, numero: undefined }));
            }}
            aria-invalid={Boolean(errores.numero)}
            aria-describedby={
              errores.numero ? "campo-numero-ayuda campo-numero-error" : "campo-numero-ayuda"
            }
            className={claseControl(errores.numero)}
          />
          <p id="campo-numero-ayuda" className="mt-1 text-sm text-gray-text">
            Como AQ-2026-000001
          </p>
          {errores.numero && (
            <p id="campo-numero-error" className={claseError}>
              {errores.numero}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="campo-email" className="mb-1 block font-semibold text-ink">
            Correo electrónico
          </label>
          <input
            id="campo-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrores((x) => ({ ...x, email: undefined }));
            }}
            aria-invalid={Boolean(errores.email)}
            aria-describedby={errores.email ? "campo-email-error" : undefined}
            className={claseControl(errores.email)}
          />
          {errores.email && (
            <p id="campo-email-error" className={claseError}>
              {errores.email}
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
            <p className={claseError}>
              No pudimos cargar la verificación. Recarga la página e intenta de nuevo.
            </p>
          )}
          {errorTurnstile && (
            <p id="campo-turnstileToken-error" className={claseError}>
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
          {enviando ? "Consultando…" : "Consultar pedido"}
        </button>
      </form>

      {pedido && <Resultado pedido={pedido} />}
    </div>
  );
}

function Resultado({ pedido }: { pedido: ResumenPedido }) {
  // El foco pasa al resultado: así también se anuncia.
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), [pedido]);

  return (
    <section
      aria-labelledby="resultado-pedido"
      className="rounded-lg border border-gray-line bg-white p-4 sm:p-6"
    >
      <h2
        id="resultado-pedido"
        ref={titulo}
        tabIndex={-1}
        className="text-xl font-bold tabular-nums text-primary"
      >
        Pedido {pedido.numero}
      </h2>
      <p className="mt-2 text-lg font-semibold text-ink">{pedido.estado}</p>
      {pedido.nota && (
        <p className="mt-1 whitespace-pre-line break-words">Guía o nota: {pedido.nota}</p>
      )}

      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-gray-text">Fecha</dt>
          <dd className="tabular-nums">{pedido.fecha}</dd>
        </div>
        <div>
          <dt className="text-sm text-gray-text">Método de entrega</dt>
          <dd>{pedido.metodo}</dd>
        </div>
      </dl>

      <h3 className="mt-4 font-semibold text-ink">Productos</h3>
      <ul className="mt-1 divide-y divide-gray-line">
        {pedido.productos.map((p, i) => (
          <li key={i} className="py-2 tabular-nums">
            {p.cantidad} × {p.descripcion}
          </li>
        ))}
      </ul>

      {pedido.flete && (
        <p className="flex justify-between gap-4 border-t border-gray-line py-2">
          <span>Domicilio</span>
          <span>{pedido.flete}</span>
        </p>
      )}

      <p className="mt-2 flex justify-between gap-4 border-t border-gray-line pt-3 text-lg font-bold text-primary">
        <span>Total</span>
        <span className="tabular-nums">{pedido.total}</span>
      </p>
    </section>
  );
}
