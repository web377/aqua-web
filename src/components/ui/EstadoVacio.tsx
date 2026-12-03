// Estado vacío: ícono grande, mensaje y la acción que sigue.
import type { LucideIcon } from "lucide-react";

export const botonVacio =
  "pulsable inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary";

export function EstadoVacio({
  Icono,
  mensaje,
  detalle,
  refMensaje,
  children,
}: {
  Icono: LucideIcon;
  mensaje: string;
  detalle?: string;
  /** Para llevar el foco al mensaje cuando lo vacío es resultado de una acción. */
  refMensaje?: React.Ref<HTMLParagraphElement>;
  children?: React.ReactNode;
}) {
  return (
    <div className="aparecer flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-4 inline-flex size-20 items-center justify-center rounded-full bg-primary/[0.07]">
        <Icono aria-hidden="true" strokeWidth={1.5} className="size-10 text-primary" />
      </span>
      <p ref={refMensaje} tabIndex={refMensaje ? -1 : undefined} className="text-lg font-bold text-ink">
        {mensaje}
      </p>
      {detalle && <p className="mt-1 max-w-sm text-gray-text">{detalle}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
