// Historial de cambios de precio en "Precios Ribi". Componente de servidor:
// solo muestra lo que ya está aplicado; no tiene acciones.
import { LIMITE_HISTORIAL, type CambioPrecio } from "@/lib/admin/precios";
import { formatCOP, formatFechaHora, formatVariacion } from "@/lib/format";

const ORIGENES: Record<CambioPrecio["origen"], string> = {
  cron: "Automático (6:00 a. m.)",
  panel: "Aplicado desde el panel",
  aprobacion: "Aprobado en el panel",
  script: "Carga por script",
};

const precio = (valor: number | null) => (valor === null ? "Sin precio" : formatCOP(valor));

export function HistorialPrecios({ cambios }: { cambios: CambioPrecio[] }) {
  return (
    <section
      aria-labelledby="titulo-historial"
      className="mt-6 rounded-2xl border border-gray-line bg-white p-5 shadow-suave"
    >
      <h2 id="titulo-historial" className="acento mb-1 text-lg font-bold text-primary">
        Historial de cambios
      </h2>
      <p className="mb-4 text-sm text-gray-text">
        Cambios de precio ya aplicados, del más reciente al más antiguo
        {cambios.length === LIMITE_HISTORIAL ? ` (últimos ${LIMITE_HISTORIAL})` : ""}.
      </p>
      {cambios.length === 0 ? (
        <p className="text-gray-text">Todavía no hay cambios de precio registrados.</p>
      ) : (
        <ul className="divide-y divide-gray-line">
          {cambios.map((c) => (
            <li key={c.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
              <span className="min-w-0 break-words">
                <span className="block font-semibold">{c.producto}</span>
                <span className="block text-sm text-gray-text">
                  {[c.detalle, `Código ${c.codigo}`].filter(Boolean).join(" · ")}
                </span>
                <span className="mt-1 block text-sm text-gray-text">
                  {formatFechaHora(c.fecha)} ·{" "}
                  {/* El origen va en texto, no solo como color. */}
                  <span className="rounded-full border border-gray-line px-2 py-0.5 font-semibold text-ink">
                    {ORIGENES[c.origen]}
                  </span>
                </span>
              </span>
              <span className="text-right tabular-nums">
                <span className="block">
                  {precio(c.anterior)} → <strong>{precio(c.nuevo)}</strong>
                </span>
                <span className="block text-sm text-gray-text">
                  {c.variacion === null ? "Sin variación calculable" : formatVariacion(c.variacion)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
