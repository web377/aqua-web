"use client";

// Diálogo de confirmación del panel. <dialog> modal: atrapa el foco y cierra con
// Escape; quien lo usa decide a dónde vuelve el foco.
export function DialogoPanel({
  ref,
  idTitulo,
  idDetalle,
  bloqueado,
  alCerrar,
  children,
}: {
  ref: React.Ref<HTMLDialogElement>;
  idTitulo: string;
  idDetalle: string;
  /** Mientras se guarda no se cierra con Escape. */
  bloqueado: boolean;
  alCerrar: () => void;
  children: React.ReactNode;
}) {
  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      aria-describedby={idDetalle}
      onCancel={(e) => {
        if (bloqueado) e.preventDefault();
      }}
      onClose={alCerrar}
      className="m-auto w-[calc(100%-2rem)] max-w-md overscroll-contain rounded-2xl bg-white p-6 text-ink shadow-suave backdrop:bg-ink/50"
    >
      {children}
    </dialog>
  );
}
