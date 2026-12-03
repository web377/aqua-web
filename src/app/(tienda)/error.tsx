"use client";

import Link from "next/link";
import { useEffect } from "react";

// Se muestra cuando falla el renderizado de una página. Al usuario nunca se le
// enseña el mensaje técnico del error.
export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="contenido"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start justify-center gap-4 px-4 py-16"
    >
      <h1 className="text-3xl font-bold text-primary">Algo salió mal</h1>
      <p className="text-gray-text">
        No pudimos cargar esta página. Intenta de nuevo en unos segundos.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="pulsable inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
        >
          Intentar de nuevo
        </button>
        <Link
          href="/"
          className="pulsable inline-flex min-h-11 items-center rounded-md border border-primary px-5 font-semibold text-primary"
        >
          Ir al inicio
        </Link>
      </div>
    </main>
  );
}
