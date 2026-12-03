"use client";

// Error de una sección del panel; el menú sigue disponible. No se registra el
// error: podría traer datos de compradores.
export default function ErrorPanel({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4 py-8">
      <h1 className="text-2xl font-bold text-primary">
        No pudimos cargar esta sección.
      </h1>
      <button
        type="button"
        onClick={() => retry()}
        className="pulsable inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
      >
        Reintentar
      </button>
    </div>
  );
}
