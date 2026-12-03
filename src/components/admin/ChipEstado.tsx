import { CHIPS, type EstadoPedido } from "@/lib/admin/estado-pedido";

export function ChipEstado({ estado }: { estado: EstadoPedido }) {
  const { texto, clases } = CHIPS[estado];
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${clases}`}
    >
      {texto}
    </span>
  );
}
