import {
  CHIPS,
  ETIQUETAS_REEMBOLSO,
  type EstadoVisible,
  type TipoReembolso,
} from "@/lib/admin/estado-pedido";

export function ChipEstado({ estado }: { estado: EstadoVisible }) {
  const { texto, clases } = CHIPS[estado];
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${clases}`}
    >
      {texto}
    </span>
  );
}

/** Etiqueta de dinero devuelto, junto al estado. Lleva texto y borde, no solo color. */
export function ChipReembolso({ tipo }: { tipo: TipoReembolso }) {
  const { texto, clases } = ETIQUETAS_REEMBOLSO[tipo];
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${clases}`}
    >
      {texto}
    </span>
  );
}
