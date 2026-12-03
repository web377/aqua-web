import type { Metadata } from "next";
import Link from "next/link";
import { BuscadorPqr } from "@/components/admin/BuscadorPqr";
import { ChipPqr } from "@/components/admin/ChipPqr";
import { requerirAdmin } from "@/lib/admin/acceso";
import { PESTANAS_PQR, leerFiltrosPqr, urlPqr } from "@/lib/admin/estado-pqr";
import { PQR_POR_PAGINA, listarPqr } from "@/lib/admin/pqr";
import { formatFechaHora } from "@/lib/format";
import { TIPOS_PQR } from "@/lib/pqr/validar-entrada";

export const metadata: Metadata = { title: "PQR · Panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

const botonPagina =
  "inline-flex min-h-11 items-center rounded-md border border-primary bg-white px-4 font-semibold text-primary";

export default async function PaginaPqr({
  searchParams,
}: PageProps<"/admin/pqr">) {
  await requerirAdmin();
  const { pestana, q, pagina } = leerFiltrosPqr(await searchParams);
  const { filas, total } = await listarPqr({ pestana, q, pagina });
  const desde = (pagina - 1) * PQR_POR_PAGINA + 1;
  const hasta = desde + filas.length - 1;

  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-primary">PQR</h1>

      <nav aria-label="Estado de las PQR" className="mb-5 overflow-x-auto">
        <ul className="flex gap-1 border-b border-gray-line">
          {PESTANAS_PQR.map((p) => (
            <li key={p.id}>
              <Link
                href={urlPqr({ pestana: p.id })}
                aria-current={p.id === pestana && !q ? "page" : undefined}
                className={`flex min-h-11 items-center whitespace-nowrap border-b-4 px-3 font-semibold ${
                  p.id === pestana && !q
                    ? "border-primary text-primary"
                    : "border-transparent text-gray-text hover:text-primary"
                }`}
              >
                {p.etiqueta}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <BuscadorPqr key={q} pestana={pestana} qActual={q} />

      {filas.length === 0 ? (
        <div className="rounded-2xl border border-gray-line bg-white p-8 text-center">
          <p className="text-gray-text">
            {q
              ? "No encontramos una PQR con ese radicado."
              : pagina > 1
                ? "No hay PQR en esta página."
                : PESTANAS_PQR.find((p) => p.id === pestana)?.vacio}
          </p>
          {pagina > 1 && (
            <Link href={urlPqr({ pestana })} className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2">
              Ir a la primera página
            </Link>
          )}
        </div>
      ) : (
        <>
          <ul className="divide-y divide-gray-line rounded-2xl border border-gray-line bg-white shadow-suave">
            {filas.map((p) => (
              <li key={p.radicado}>
                <Link
                  href={`/admin/pqr/${p.radicado}`}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 hover:bg-neutral"
                >
                  <span className="font-bold tabular-nums text-primary underline underline-offset-2">
                    {p.radicado}
                  </span>
                  <span>{TIPOS_PQR[p.tipo]}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{p.nombre}</span>
                  <span className="text-sm tabular-nums text-gray-text">
                    {formatFechaHora(p.creado_en)}
                  </span>
                  <ChipPqr estado={p.estado} />
                </Link>
              </li>
            ))}
          </ul>
          <nav aria-label="Paginación" className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm tabular-nums text-gray-text">
              Mostrando {desde}–{hasta} de {total}
            </p>
            <div className="flex gap-2">
              {pagina > 1 && (
                <Link href={urlPqr({ pestana, q, pagina: pagina - 1 })} className={botonPagina}>
                  Anterior
                </Link>
              )}
              {hasta < total && (
                <Link href={urlPqr({ pestana, q, pagina: pagina + 1 })} className={botonPagina}>
                  Siguiente
                </Link>
              )}
            </div>
          </nav>
        </>
      )}
    </>
  );
}
