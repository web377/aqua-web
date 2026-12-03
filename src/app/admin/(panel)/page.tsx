import type { Metadata } from "next";
import Link from "next/link";
import { requerirAdmin } from "@/lib/admin/acceso";
import { listarPorConfirmar } from "@/lib/admin/pedidos";

export const metadata: Metadata = { title: "Inicio del panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

const tarjeta = "rounded-2xl border border-gray-line bg-white p-5 shadow-suave";
const tituloTarjeta = "mb-4 text-lg font-bold text-primary";

export default async function PaginaInicioPanel() {
  // Cada página comprueba la sesión: el layout no se vuelve a ejecutar al
  // navegar entre secciones.
  await requerirAdmin();
  const pedidos = await listarPorConfirmar();

  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-primary">
        Inicio
      </h1>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <section aria-labelledby="titulo-por-confirmar" className={tarjeta}>
          <h2 id="titulo-por-confirmar" className={tituloTarjeta}>
            Pedidos por confirmar
          </h2>
          {pedidos.length === 0 ? (
            <p className="text-gray-text">
              No hay pedidos esperando confirmación de pago.
            </p>
          ) : (
            <ul className="divide-y divide-gray-line border-y border-gray-line">
              {pedidos.map((p) => (
                <li key={p.numero}>
                  <Link
                    href={`/admin/pedidos/${p.numero}`}
                    className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:bg-neutral"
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

        <section aria-labelledby="titulo-pqr" className={tarjeta}>
          <h2 id="titulo-pqr" className={tituloTarjeta}>
            PQR
          </h2>
          <p className="text-gray-text">
            Este bloque se construye en una próxima tarea.
          </p>
        </section>
      </div>
    </>
  );
}
