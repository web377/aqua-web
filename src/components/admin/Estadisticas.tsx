// Estadísticas del inicio del panel. La sesión ya la comprobó la página.
import Link from "next/link";
import { ArrowDown, ArrowUp, ChartColumn, TriangleAlert } from "lucide-react";
import { GraficaVentas } from "@/components/admin/GraficaVentas";
import { Cargando, Hueso } from "@/components/ui/Esqueleto";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import { alturasDeBarras, textoVariacion, type Estadisticas } from "@/lib/admin/estadisticas";
import { leerEstadisticas } from "@/lib/admin/leer-estadisticas";
import { formatCOP, formatDiaMes } from "@/lib/format";

const tarjeta = "rounded-2xl border border-gray-line bg-white p-5 shadow-suave";
const tituloTarjeta = "mb-4 text-lg font-bold text-primary";
const cifra = "text-2xl font-bold tabular-nums text-ink";

export async function SeccionEstadisticas() {
  // Un fallo aquí no debe tumbar los pendientes del panel.
  const estadisticas = await leerEstadisticas().catch(() => null);

  if (!estadisticas) {
    return (
      <div className={`mb-6 ${tarjeta}`}>
        <EstadoVacio Icono={TriangleAlert} mensaje="No pudimos cargar las estadísticas.">
          <Link href="/admin/pedidos?pestana=todos" className={botonVacio}>
            Ver los pedidos
          </Link>
        </EstadoVacio>
      </div>
    );
  }
  return <VistaEstadisticas e={estadisticas} />;
}

function Variacion({ e }: { e: Estadisticas }) {
  const { cambio, referencia } = textoVariacion(e.variacion);
  if (e.variacion === null) {
    return <p className="text-sm text-gray-text">{referencia}</p>;
  }
  const baja = e.variacion < 0;
  const Icono = baja ? ArrowDown : ArrowUp;
  return (
    <p className="text-sm text-gray-text">
      <span
        className={`inline-flex items-center gap-1 font-bold tabular-nums ${
          baja ? "text-brand-red" : "text-green-800"
        }`}
      >
        {e.variacion !== 0 && <Icono aria-hidden="true" className="size-4" />}
        {cambio}
      </span>{" "}
      {referencia} ({formatCOP(e.ventasMesAnterior)})
    </p>
  );
}

function VistaEstadisticas({ e }: { e: Estadisticas }) {
  const hayVentas = e.porDia.some((d) => d.total > 0);
  const alturas = alturasDeBarras(e.porDia);

  return (
    <section aria-label="Estadísticas" className="aparecer mb-6 space-y-6">
      <dl className="grid gap-4 sm:grid-cols-3">
        <div className={tarjeta}>
          <dt className="text-sm font-semibold text-gray-text">Ventas del mes</dt>
          <dd>
            <p className={cifra}>{formatCOP(e.ventasMes)}</p>
            <Variacion e={e} />
          </dd>
        </div>
        <div className={tarjeta}>
          <dt className="text-sm font-semibold text-gray-text">Pedidos creados en el mes</dt>
          <dd>
            <p className={cifra}>{e.pedidosCreados}</p>
            <p className="text-sm text-gray-text">
              {e.creadosPagados} de ellos {e.creadosPagados === 1 ? "se pagó" : "se pagaron"}
            </p>
          </dd>
        </div>
        <div className={tarjeta}>
          <dt className="text-sm font-semibold text-gray-text">Ticket promedio pagado</dt>
          <dd>
            <p className={cifra}>
              {e.ticketPromedio === null ? "Sin pagos" : formatCOP(e.ticketPromedio)}
            </p>
            <p className="text-sm text-gray-text">Por pedido pagado este mes</p>
          </dd>
        </div>
      </dl>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <section aria-labelledby="titulo-ventas-dia" className={`min-w-0 ${tarjeta}`}>
          <h2 id="titulo-ventas-dia" className={`acento ${tituloTarjeta}`}>
            Ventas de los últimos 30 días
          </h2>
          {hayVentas ? (
            <GraficaVentas
              maximo={formatCOP(Math.max(...e.porDia.map((d) => d.total)))}
              barras={e.porDia.map((d, i) => ({
                dia: formatDiaMes(d.dia),
                total: formatCOP(d.total),
                alto: alturas[i],
              }))}
            />
          ) : (
            <EstadoVacio
              Icono={ChartColumn}
              mensaje="Todavía no hay ventas en estos días."
              detalle="Aparecen cuando confirmas el pago de un pedido."
            >
              <Link href="/admin/pedidos" className={botonVacio}>
                Ver pedidos
              </Link>
            </EstadoVacio>
          )}
        </section>

        <section aria-labelledby="titulo-mas-vendidos" className={tarjeta}>
          <h2 id="titulo-mas-vendidos" className={`acento ${tituloTarjeta}`}>
            Más vendidos del mes
          </h2>
          {e.masVendidos.length === 0 ? (
            <p className="py-4 text-gray-text">Aún no hay unidades pagadas este mes.</p>
          ) : (
            <ol className="divide-y divide-gray-line border-y border-gray-line">
              {e.masVendidos.map((p, i) => (
                <li key={p.nombre} className="flex items-baseline gap-3 py-3">
                  <span aria-hidden="true" className="w-4 font-bold tabular-nums text-gray-text">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 font-semibold">{p.nombre}</span>
                  <span className="shrink-0 text-sm tabular-nums text-gray-text">
                    {p.unidades} {p.unidades === 1 ? "unidad" : "unidades"}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </section>
  );
}

export function EsqueletoEstadisticas() {
  return (
    <Cargando texto="Cargando estadísticas" className="mb-6 space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`space-y-3 ${tarjeta}`}>
            <Hueso className="h-4 w-32" />
            <Hueso className="h-8 w-40" />
            <Hueso className="h-4 w-full" />
          </div>
        ))}
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className={`space-y-4 ${tarjeta}`}>
          <Hueso className="h-6 w-64 max-w-full" />
          <Hueso className="h-56 w-full" />
        </div>
        <div className={`space-y-4 ${tarjeta}`}>
          <Hueso className="h-6 w-48" />
          {[0, 1, 2, 3, 4].map((i) => (
            <Hueso key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
    </Cargando>
  );
}
