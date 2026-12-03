import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Página no encontrada",
};

export default function NotFound() {
  return (
    <main
      id="contenido"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start justify-center gap-4 px-4 py-16"
    >
      <h1 className="text-3xl font-bold text-primary">
        No encontramos esta página
      </h1>
      <p className="text-gray-text">
        Puede que el enlace esté mal escrito o que la página ya no exista.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/"
          className="pulsable inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
        >
          Ir al inicio
        </Link>
        <Link
          href="/catalogo"
          className="pulsable inline-flex min-h-11 items-center rounded-md border border-primary px-5 font-semibold text-primary"
        >
          Ver productos
        </Link>
      </div>
    </main>
  );
}
