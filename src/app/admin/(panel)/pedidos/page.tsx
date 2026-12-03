import type { Metadata } from "next";
import Link from "next/link";
import { BuscadorPedidos } from "@/components/admin/BuscadorPedidos";
import { ListaPedidos } from "@/components/admin/ListaPedidos";
import { requerirAdmin } from "@/lib/admin/acceso";
import { PESTANAS, leerFiltros, urlLista } from "@/lib/admin/estado-pedido";
import {
  POR_PAGINA,
  contarPorConfirmar,
  listarPedidos,
} from "@/lib/admin/pedidos";

export const metadata: Metadata = { title: "Pedidos · Panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

const enlace =
  "inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline";
const botonPagina =
  "inline-flex min-h-11 items-center rounded-md border px-4 font-semibold";

export default async function PaginaPedidos({
  searchParams,
}: PageProps<"/admin/pedidos">) {
  await requerirAdmin();
  const filtros = leerFiltros(await searchParams);
  const { pestana, q, pagina, qRechazada } = filtros;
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
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-primary">
        Pedidos
      </h1>

      <nav aria-label="Estado de los pedidos" className="mb-5 overflow-x-auto">
        <ul className="flex gap-1 border-b border-gray-line">
          {PESTANAS.map((p) => (
            <li key={p.id}>
              <Link
                href={urlLista({ pestana: p.id, q })}
                aria-current={p.id === pestana ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 whitespace-nowrap border-b-4 px-3 font-semibold ${
                  p.id === pestana
                    ? "border-primary text-primary"
                    : "border-transparent text-gray-text hover:text-primary"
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
          <div className="rounded-2xl border border-gray-line bg-white p-8 text-center">
            <p className="text-gray-text">
              {pagina > 1
                ? "No hay pedidos en esta página."
                : q
                  ? "No encontramos pedidos con esa búsqueda en esta pestaña."
                  : PESTANAS.find((p) => p.id === pestana)?.vacio}
            </p>
            {pagina > 1 && (
              <Link href={urlLista({ pestana, q })} className={enlace}>
                Ir a la primera página
              </Link>
            )}
            {pagina === 1 && q && pestana !== "todos" && (
              <Link href={urlLista({ pestana: "todos", q })} className={enlace}>
                Buscar en “Todos”
              </Link>
            )}
          </div>
        ) : (
          <>
            <ListaPedidos filas={filas} />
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
