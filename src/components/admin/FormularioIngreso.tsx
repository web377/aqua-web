"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ingresar, type EstadoIngreso } from "@/app/admin/acciones";
import { useTurnstile } from "@/components/turnstile/useTurnstile";

// Mínimo 16 px (text-base) para que el celular no haga zoom al enfocar.
const control =
  "min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink";

export function FormularioIngreso({ errorInicial }: { errorInicial?: string }) {
  const [estado, accion, enviando] = useActionState<EstadoIngreso, FormData>(
    ingresar,
    { error: errorInicial },
  );
  const correo = useRef<HTMLInputElement>(null);
  // Controlado: así se conserva lo escrito tras un fallo sin devolverlo desde
  // el servidor.
  const [email, setEmail] = useState("");

  const { contenedor, token, fallo: falloWidget, reiniciar } = useTurnstile();
  const [faltaToken, setFaltaToken] = useState(false);

  // Tras un intento fallido el foco vuelve al primer campo y se pide un token
  // nuevo: el anterior ya no sirve.
  useEffect(() => {
    if (!estado.fallo) return;
    correo.current?.focus();
    reiniciar();
  }, [estado, reiniciar]);

  return (
    <form
      action={accion}
      onSubmit={(e) => {
        // Sin token no se envía: el servidor lo rechazaría igual.
        setFaltaToken(!token);
        if (!token) e.preventDefault();
      }}
      className="space-y-4"
    >
      <input type="hidden" name="turnstileToken" value={token} />
      <div>
        <label htmlFor="email" className="mb-1 block font-semibold">
          Correo
        </label>
        <input
          ref={correo}
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-describedby={estado.error ? "error-ingreso" : undefined}
          className={control}
        />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block font-semibold">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-describedby={estado.error ? "error-ingreso" : undefined}
          className={control}
        />
      </div>
      {/* El widget mide 300 px: se sale del relleno de la tarjeta para caber. */}
      <div ref={contenedor} className="-mx-4 flex min-h-[65px] justify-center" />
      <div aria-live="polite">
        {falloWidget && (
          <p className="font-semibold text-brand-red">
            No pudimos cargar la verificación. Recarga la página e intenta de nuevo.
          </p>
        )}
        {faltaToken && !token && !falloWidget && (
          <p className="font-semibold text-brand-red">
            Completa la verificación para continuar.
          </p>
        )}
        {estado.error && !enviando && !(faltaToken && !token) && (
          <p id="error-ingreso" className="font-semibold text-brand-red">
            {estado.error}
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={enviando}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-80"
      >
        {enviando ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
