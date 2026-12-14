import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CircleCheck, Inbox, TriangleAlert } from "lucide-react";
import { nombreAdministradora } from "@content/business";
import {
  EsqueletoEstadisticas,
  SeccionEstadisticas,
} from "@/components/admin/Estadisticas";
import { ResumenHoy } from "@/components/admin/ResumenHoy";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import { requerirAdmin } from "@/lib/admin/acceso";
import { pqrPorVencer, resumenDelDia, saludo } from "@/lib/admin/inicio";
import {
  contarConErrorRibi,
  contarPorDespachar,
  listarPorConfirmar,
} from "@/lib/admin/pedidos";
import { listarFechasPqrAbiertas, listarPqrRecibidas } from "@/lib/admin/pqr";
import { formatDiaLargo, formatFechaHora } from "@/lib/format";
import { TIPOS_PQR } from "@/lib/pqr/validar-entrada";
import { revisarInterrumpidos } from "@/lib/ribi/envio-pedido";

export const metadata: Metadata = { title: "Inicio del panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

const tarjeta = "rounded-2xl border border-gray-line bg-white p-5 shadow-suave";
const tituloTarjeta = "acento mb-4 text-lg font-bold text-primary";

export default async function PaginaInicioPanel() {
  // Cada página comprueba la sesión: el layout no se vuelve a ejecutar al
  // navegar entre secciones.
  await requerirAdmin();
  // Como en la lista de pedidos: los envíos cortados también cuentan como error.
  await revisarInterrumpidos();
  // Un fallo en una consulta no debe tumbar las demás.
  const [pedidos, pqr, porDespachar, errorRibi, abiertas] = await Promise.all([
    listarPorConfirmar(),
    listarPqrRecibidas().catch(() => null),
    contarPorDespachar().catch(() => null),
    contarConErrorRibi().catch(() => null),
    listarFechasPqrAbiertas().catch(() => null),
  ]);
  const ahora = new Date();
  const cifras = {
    porConfirmar: pedidos.length,
    porDespachar,
    pqrAbiertas: abiertas?.length ?? null,
    errorRibi,
  };

  return (
    <>
      <header className="aparecer mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          {saludo(ahora)}, {nombreAdministradora}
        </h1>
        <p className="mt-1 text-gray-text">{formatDiaLargo(ahora)}</p>
        <p className="mt-3 text-lg font-semibold text-ink">{resumenDelDia(cifras)}</p>
      </header>
      <ResumenHoy
        cifras={cifras}
        porVencer={abiertas?.filter((f) => pqrPorVencer(f, ahora)).length ?? 0}
      />
      {/* Aparte: los pendientes no esperan a las estadísticas. */}
      <Suspense fallback={<EsqueletoEstadisticas />}>
        <SeccionEstadisticas />
      </Suspense>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <section aria-labelledby="titulo-por-confirmar" className={tarjeta} data-revelar>
          <h2 id="titulo-por-confirmar" className={tituloTarjeta}>
            Pedidos por confirmar
          </h2>
          {pedidos.length === 0 ? (
            <EstadoVacio Icono={CircleCheck} mensaje="No hay pagos por confirmar. ¡Vas al día!">
              <Link href="/admin/pedidos?pestana=todos" className={botonVacio}>
                Ver todos los pedidos
              </Link>
            </EstadoVacio>
          ) : (
            <ul className="divide-y divide-gray-line border-y border-gray-line">
              {pedidos.map((p) => (
                <li key={p.numero}>
                  <Link
                    href={`/admin/pedidos/${p.numero}`}
                    className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:bg-warm"
                  >
                    <span className="font-semibold text-primary underline underline-offset-2">
                      {p.numero}
                    </span>
                    <span className="font-bold tabular-nums">{p.total}</span>
                    <span className="w-full text-sm font-semibold text-amber-800 sm:w-32 sm:text-right">
                      {p.restante}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="titulo-pqr" className={tarjeta} data-revelar>
          <h2 id="titulo-pqr" className={tituloTarjeta}>
            PQR recibidas
          </h2>
          {pqr === null ? (
            <EstadoVacio Icono={TriangleAlert} mensaje="No pudimos cargar las PQR.">
              <Link href="/admin/pqr" className={botonVacio}>
                Abrir PQR
              </Link>
            </EstadoVacio>
          ) : pqr.length === 0 ? (
            <EstadoVacio Icono={Inbox} mensaje="No hay PQR nuevas. Los clientes están contentos.">
              <Link href="/admin/pqr" className={botonVacio}>
                Ver PQR
              </Link>
            </EstadoVacio>
          ) : (
            <ul className="divide-y divide-gray-line border-y border-gray-line">
              {pqr.map((p) => (
                <li key={p.radicado}>
                  <Link
                    href={`/admin/pqr/${p.radicado}`}
                    className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:bg-warm"
                  >
                    <span className="font-semibold tabular-nums text-primary underline underline-offset-2">
                      {p.radicado}
                    </span>
                    <span className="font-semibold">{TIPOS_PQR[p.tipo]}</span>
                    <span className="w-full text-sm tabular-nums text-gray-text">
                      {formatFechaHora(p.creado_en)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
