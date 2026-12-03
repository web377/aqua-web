import { CHIPS_PQR, type EstadoPqr } from "@/lib/admin/estado-pqr";

export function ChipPqr({ estado }: { estado: EstadoPqr }) {
  const { texto, clases } = CHIPS_PQR[estado];
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${clases}`}
    >
      {texto}
    </span>
  );
}
