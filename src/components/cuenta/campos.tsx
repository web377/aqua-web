// Campo con etiqueta, ayuda y error, y las clases que comparten los formularios de
// la cuenta.
import type { ReactNode } from "react";

// Mínimo 16 px (text-base) para que el celular no haga zoom al enfocar.
const control = "min-h-11 w-full rounded-md border bg-white px-3 text-base text-ink";

export const claseControl = (error: string | undefined) =>
  `${control} ${error ? "border-brand-red" : "border-gray-muted"}`;

export const claseError = "mt-1 text-sm font-semibold text-brand-red";
export const claseTarjeta = "space-y-4 rounded-2xl border border-gray-line bg-white p-4 sm:p-6";
export const botonPrimario =
  "pulsable inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-80";
export const botonSecundario =
  "pulsable inline-flex min-h-11 items-center justify-center rounded-md border border-primary bg-white px-5 font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-70";
export const botonPeligro =
  "pulsable inline-flex min-h-11 items-center justify-center rounded-md bg-brand-red px-5 font-semibold text-white focus-visible:outline-brand-red disabled:cursor-not-allowed disabled:opacity-70";

export const enfocarCampo = (campo: string) =>
  document.getElementById(`campo-${campo}`)?.focus();

export function Campo({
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
        <p id={`${id}-ayuda`} className="mt-1 text-sm text-gray-text">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={claseError}>
          {error}
        </p>
      )}
    </div>
  );
}
