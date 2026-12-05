"use client";

// Ingreso sin contraseña: primero el correo y luego el código de 6 dígitos.
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { pedirCodigo, verificarCodigo } from "@/app/(tienda)/ingresar/acciones";
import { useTurnstile } from "@/components/turnstile/useTurnstile";
import { CODIGO } from "@/lib/cuenta/ingreso";
import { EMAIL } from "@/lib/pedidos/validar-entrada";
import {
  Campo,
  botonPrimario,
  claseControl,
  claseError,
  claseTarjeta,
  enfocarCampo,
} from "./campos";

const MENSAJES = {
  correo_invalido: "Escribe un correo válido, por ejemplo nombre@correo.com.",
  falta_autorizacion: "Debes autorizar el tratamiento de tus datos para continuar.",
  verificacion: "No pudimos verificar el envío. Intenta de nuevo.",
  espera: "Espera un momento antes de pedir otro código.",
  fallo: "No pudimos enviar el código. Intenta de nuevo.",
};

export function FormularioIngresoCliente() {
  // El correo vive solo en memoria: no va en la URL ni lo devuelve el servidor.
  const [email, setEmail] = useState("");
  const [paso, setPaso] = useState<"correo" | "codigo">("correo");

  // Cada paso es un componente: al volver al correo se monta un Turnstile nuevo.
  return paso === "correo" ? (
    <PasoCorreo email={email} setEmail={setEmail} alEnviar={() => setPaso("codigo")} />
  ) : (
    <PasoCodigo email={email} volver={() => setPaso("correo")} />
  );
}

function PasoCorreo({
  email,
  setEmail,
  alEnviar,
}: {
  email: string;
  setEmail: (valor: string) => void;
  alEnviar: () => void;
}) {
  const { contenedor, token, fallo, reiniciar } = useTurnstile();
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string>();
  const [aviso, setAviso] = useState("");
  const [autoriza, setAutoriza] = useState(false);
  const [errorAutoriza, setErrorAutoriza] = useState<string>();

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setAviso("");
    if (!EMAIL.test(email.trim())) {
      setError(MENSAJES.correo_invalido);
      enfocarCampo("email");
      return;
    }
    if (!autoriza) {
      setErrorAutoriza(MENSAJES.falta_autorizacion);
      enfocarCampo("autorizaDatos");
      return;
    }
    // Sin token no se envía: Supabase lo rechazaría igual.
    if (!token) {
      setAviso("Completa la verificación para continuar.");
      return;
    }
    const datos = new FormData();
    datos.set("email", email);
    datos.set("turnstileToken", token);
    datos.set("autorizaDatos", "si");
    iniciar(async () => {
      try {
        const resultado = await pedirCodigo(datos);
        if (resultado === "enviado") return alEnviar();
        if (resultado === "correo_invalido") setError(MENSAJES.correo_invalido);
        else setAviso(MENSAJES[resultado]);
      } catch (e) {
        unstable_rethrow(e);
        setAviso(MENSAJES.fallo);
      }
      reiniciar();
    });
  }

  return (
    // method="post": si se envía antes de que cargue el JavaScript, el navegador
    // no pone el correo en la URL.
    <form method="post" onSubmit={enviar} noValidate className={claseTarjeta}>
      <p>Te enviamos un código a tu correo; no necesitas contraseña.</p>
      <Campo campo="email" etiqueta="Correo electrónico" error={error}>
        {(p) => (
          <input
            {...p}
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
              setError(undefined);
            }}
            className={claseControl(error)}
          />
        )}
      </Campo>
      <div>
        <div className="flex items-start gap-3">
          <input
            id="campo-autorizaDatos"
            type="checkbox"
            name="autorizaDatos"
            checked={autoriza}
            onChange={(e) => {
              setAutoriza(e.target.checked);
              setErrorAutoriza(undefined);
            }}
            aria-invalid={Boolean(errorAutoriza)}
            aria-describedby={errorAutoriza ? "campo-autorizaDatos-error" : undefined}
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
        {errorAutoriza && (
          <p id="campo-autorizaDatos-error" className={claseError}>
            {errorAutoriza}
          </p>
        )}
      </div>
      <div className="min-h-[65px]">
        <div ref={contenedor} />
      </div>
      {fallo && (
        <p className={claseError}>
          No pudimos cargar la verificación. Recarga la página e intenta de nuevo.
        </p>
      )}
      <p aria-live="polite" className="font-semibold text-brand-red">
        {aviso}
      </p>
      <button type="submit" disabled={enviando} className={`${botonPrimario} w-full`}>
        {enviando ? "Enviando…" : "Enviarme el código"}
      </button>
    </form>
  );
}

function PasoCodigo({ email, volver }: { email: string; volver: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string>();
  const [enviando, iniciar] = useTransition();
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => campo.current?.focus(), []);

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    if (!CODIGO.test(codigo.trim())) {
      setError("Escribe los 6 dígitos del código.");
      enfocarCampo("codigo");
      return;
    }
    const datos = new FormData();
    datos.set("email", email);
    datos.set("codigo", codigo);
    iniciar(async () => {
      try {
        // Si es correcto, la acción redirige y esto no continúa.
        if ((await verificarCodigo(datos)) === false) {
          setError("El código no es válido o ya venció.");
          enfocarCampo("codigo");
        }
      } catch (e) {
        unstable_rethrow(e);
        setError("No pudimos verificar el código. Intenta de nuevo.");
      }
    });
  }

  return (
    <form method="post" onSubmit={enviar} noValidate className={claseTarjeta}>
      <p aria-live="polite">
        Si el correo es válido, te enviamos un código de 6 dígitos. Revisa también la
        carpeta de spam.
      </p>
      <Campo campo="codigo" etiqueta="Código" error={error}>
        {(p) => (
          <input
            {...p}
            ref={campo}
            name="codigo"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={codigo}
            onChange={(e) => {
              setCodigo(e.target.value.replace(/\D/g, ""));
              setError(undefined);
            }}
            className={`${claseControl(error)} tabular-nums tracking-widest`}
          />
        )}
      </Campo>
      <button type="submit" disabled={enviando} className={`${botonPrimario} w-full`}>
        {enviando ? "Verificando…" : "Ingresar"}
      </button>
      <button
        type="button"
        onClick={volver}
        disabled={enviando}
        className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
      >
        Cambiar el correo o pedir otro código
      </button>
    </form>
  );
}
