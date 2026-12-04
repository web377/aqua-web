// Interruptor accesible. El estado se lee también en texto, no solo por color.
export function Interruptor({
  activo,
  nombre,
  textoActivo,
  textoInactivo,
  onCambiar,
}: {
  activo: boolean;
  /** Nombre accesible; no cambia con el estado. */
  nombre: string;
  textoActivo: string;
  textoInactivo: string;
  onCambiar: (activo: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={nombre}
      onClick={() => onCambiar(!activo)}
      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md text-sm font-semibold"
    >
      <span
        aria-hidden="true"
        className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 ${
          activo ? "bg-primary" : "bg-gray-muted"
        }`}
      >
        <span
          className={`size-5 rounded-full bg-white motion-safe:transition-transform ${
            activo ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
      <span aria-hidden="true" className="min-w-20 text-left">
        {activo ? textoActivo : textoInactivo}
      </span>
    </button>
  );
}
