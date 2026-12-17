"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copia un texto al portapapeles y lo avisa con texto, no solo con el ícono. */
export function BotonCopiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [estado, setEstado] = useState<"" | "copiado" | "error">("");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado("copiado");
    } catch {
      // Sin permiso del navegador: se avisa y el id sigue visible para copiarlo a mano.
      setEstado("error");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copiar}
        aria-label={etiqueta}
        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-primary bg-white px-4 font-semibold text-primary focus-visible:outline-primary"
      >
        {estado === "copiado" ? (
          <Check aria-hidden="true" className="size-4" />
        ) : (
          <Copy aria-hidden="true" className="size-4" />
        )}
        {estado === "copiado" ? "Copiado" : "Copiar"}
      </button>
      <span aria-live="polite" className="sr-only">
        {estado === "copiado" ? "Id copiado" : estado === "error" ? "No se pudo copiar" : ""}
      </span>
      {estado === "error" && (
        <span className="text-sm font-semibold text-brand-red">No se pudo copiar.</span>
      )}
    </>
  );
}
