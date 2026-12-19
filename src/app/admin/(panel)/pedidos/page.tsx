import type { Metadata } from "next";
import Link from "next/link";
import { Inbox, SearchX } from "lucide-react";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import { BuscadorPedidos } from "@/components/admin/BuscadorPedidos";
import { ListaPedidos } from "@/components/admin/ListaPedidos";
import { requerirAdmin } from "@/lib/admin/acceso";
import { BotonActualizar } from "@/components/admin/BotonActualizar";
import { PESTANAS, leerFiltros, urlLista } from "@/lib/admin/estado-pedido";
import {
  POR_PAGINA,
  contarPorConfirmar,
  listarPedidos,
} from "@/lib/admin/pedidos";
import { revisarInterrumpidos } from "@/lib/ribi/envio-pedido";

export const metadata: Metadata = { title: "Pedidos · Panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

const botonPagina =
  "pulsable inline-flex min-h-11 items-center rounded-md border px-4 font-semibold";

export default async function PaginaPedidos({
  searchParams,
}: PageProps<"/admin/pedidos">) {
  await requerirAdmin();
  const filtros = leerFiltros(await searchParams);
  const { pestana, q, pagina, qRechazada } = filtros;
  // Antes de listar, para que la pestaña de errores ya los incluya.
  await revisarInterrumpidos();
  const [{ filas, total }, porConfirmar] = await Promise.all([
    listarPedidos(filtros),
    contarPorConfirmar(),
  ]);

  const desde = (pagina - 1) * POR_PAGINA + 1;
  const hasta = desde + filas.length - 1;
  const hayAnterior = pagina > 1;
  const haySiguiente = hasta < total;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <h1 className="acento text-3xl font-bold tracking-tight text-primary">Pedidos</h1>
        <BotonActualizar />
      </div>

      <nav aria-label="Estado de los pedidos" className="mb-5 overflow-x-auto">
        <ul className="flex gap-1 border-b border-gray-line">
          {PESTANAS.map((p) => (
            <li key={p.id}>
              <Link
                href={urlLista({ pestana: p.id, q })}
                aria-current={p.id === pestana ? "page" : undefined}
                className={`pestana flex min-h-11 items-center gap-2 whitespace-nowrap px-3 font-semibold ${
                  p.id === pestana ? "text-primary" : "text-gray-text hover:text-primary"
                }`}
              >
                {p.etiqueta}
                {p.id === "por_confirmar" && (
                  <span className="rounded-full bg-primary/10 px-2 text-sm tabular-nums text-primary">
                    {porConfirmar}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {qRechazada && (
        <p role="status" className="mb-4 font-semibold text-ink">
          Para buscar por documento usa el buscador.
        </p>
      )}

      {/* La key descarta los resultados de búsqueda al cambiar de pestaña o página. */}
      <BuscadorPedidos
        key={`${pestana}|${q}|${pagina}`}
        pestana={pestana}
        qActual={q}
      >
        {filas.length === 0 ? (
          <div className="rounded-2xl border border-gray-line bg-white">
            <EstadoVacio
              Icono={q ? SearchX : Inbox}
              mensaje={
                (pagina > 1
                  ? "No hay pedidos en esta página."
                  : q
                    ? "No encontramos pedidos con esa búsqueda en esta pestaña."
                    : PESTANAS.find((p) => p.id === pestana)?.vacio) ?? ""
              }
            >
              {pagina > 1 ? (
                <Link href={urlLista({ pestana, q })} className={botonVacio}>
                  Ir a la primera página
                </Link>
              ) : q && pestana !== "todos" ? (
                <Link href={urlLista({ pestana: "todos", q })} className={botonVacio}>
                  Buscar en “Todos”
                </Link>
              ) : pestana !== "todos" ? (
                <Link href={urlLista({ pestana: "todos" })} className={botonVacio}>
                  Ver todos los pedidos
                </Link>
              ) : (
                <Link href="/admin" className={botonVacio}>
                  Ir al inicio del panel
                </Link>
              )}
            </EstadoVacio>
          </div>
        ) : (
          <>
            <div key={`${pestana}|${pagina}`} className="aparecer">
              <ListaPedidos filas={filas} />
            </div>
            <nav
              aria-label="Paginación"
              className="mt-4 flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-sm tabular-nums text-gray-text">
                Mostrando {desde}–{hasta} de {total}
              </p>
              <div className="flex gap-2">
                {hayAnterior ? (
                  <Link
                    href={urlLista({ pestana, q, pagina: pagina - 1 })}
                    className={`${botonPagina} border-primary bg-white text-primary`}
                  >
                    Anterior
                  </Link>
                ) : (
                  <span aria-disabled="true" className={`${botonPagina} border-gray-line text-gray-muted`}>
                    Anterior
                  </span>
                )}
                {haySiguiente ? (
                  <Link
                    href={urlLista({ pestana, q, pagina: pagina + 1 })}
                    className={`${botonPagina} border-primary bg-white text-primary`}
                  >
                    Siguiente
                  </Link>
                ) : (
                  <span aria-disabled="true" className={`${botonPagina} border-gray-line text-gray-muted`}>
                    Siguiente
                  </span>
                )}
              </div>
            </nav>
          </>
        )}
      </BuscadorPedidos>
    </>
  );
}
