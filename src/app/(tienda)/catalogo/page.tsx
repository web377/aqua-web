import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { business } from "@content/business";
import { FiltrosCatalogo } from "@/components/catalogo/FiltrosCatalogo";
import { Paginacion } from "@/components/catalogo/Paginacion";
import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import {
  ORDENES,
  filtrarCatalogo,
  type Orden,
} from "@/lib/catalogo/filtrar";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";
import type { Linea } from "@/lib/catalogo/tipos";

type SearchParams = Record<string, string | string[] | undefined>;

// Los valores inválidos se ignoran en vez de dar error.
function leerParametros(params: SearchParams, lineas: Linea[]) {
  const primero = (valor: string | string[] | undefined) =>
    Array.isArray(valor) ? valor[0] : valor;

  const lineaCruda = primero(params.linea);
  const linea = lineas.find((l) => l.slug === lineaCruda);
  const q = primero(params.q)?.trim().slice(0, 100) || undefined;
  const ordenCrudo = primero(params.orden);
  const orden: Orden = ORDENES.find((o) => o === ordenCrudo) ?? "nombre";
  const paginaCruda = primero(params.pagina);
  const pagina =
    paginaCruda !== undefined && /^\d+$/.test(paginaCruda) && Number(paginaCruda) >= 1
      ? Number(paginaCruda)
      : undefined;

  return { linea, q, orden, pagina };
}

export async function generateMetadata({
  searchParams,
}: PageProps<"/catalogo">): Promise<Metadata> {
  const [params, { lineas }] = await Promise.all([
    searchParams,
    obtenerCatalogo(),
  ]);
  const { linea } = leerParametros(params, lineas);
  const titulo = linea?.nombre ?? "Productos";
  return {
    title: titulo,
    description: `${titulo} en ${business.tradeName}, ${business.address.city}.`,
  };
}

export default function PaginaCatalogo({ searchParams }: PageProps<"/catalogo">) {
  return (
    <main
      id="contenido"
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-8"
    >
      {/* searchParams se conoce solo al recibir la petición: todo lo que
          depende de él va dentro de Suspense para que el resto se
          prerenderice. */}
      <Suspense fallback={<EsqueletoCatalogo />}>
        <ContenidoCatalogo searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ContenidoCatalogo({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [params, { lineas, productos }] = await Promise.all([
    searchParams,
    obtenerCatalogo(),
  ]);
  const { linea, q, orden, pagina } = leerParametros(params, lineas);
  const resultado = filtrarCatalogo(productos, {
    linea: linea?.slug,
    q,
    orden,
    pagina,
  });
  const hayFiltros = Boolean(linea || q || orden !== "nombre");

  return (
    <>
      <h1 className="mb-2 text-3xl font-bold text-primary">
        {linea?.nombre ?? "Productos"}
      </h1>
      {q && (
        <p className="mb-4 text-gray-text">
          Resultados para «{q}»: {resultado.total}{" "}
          {resultado.total === 1 ? "producto" : "productos"}
        </p>
      )}

      <FiltrosCatalogo
        lineas={lineas}
        linea={linea?.slug}
        q={q}
        orden={orden}
        hayFiltros={hayFiltros}
      />

      {resultado.items.length === 0 ? (
        <div className="py-12">
          <p className="mb-4 text-lg">
            No encontramos productos con esos filtros.
          </p>
          <Link
            href="/catalogo"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
          >
            Ver todos los productos
          </Link>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {resultado.items.map((producto) => (
              <TarjetaProducto key={producto.slug} producto={producto} />
            ))}
          </ul>
          <Paginacion
            pagina={resultado.pagina}
            totalPaginas={resultado.totalPaginas}
            linea={linea?.slug}
            q={q}
            orden={orden}
          />
        </>
      )}
    </>
  );
}

function EsqueletoCatalogo() {
  return (
    <div>
      <p role="status" className="sr-only">
        Cargando productos
      </p>
      <div aria-hidden="true">
        <div className="mb-6 h-9 w-48 animate-pulse rounded bg-gray-line" />
        <div className="mb-6 h-24 animate-pulse rounded bg-neutral" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-lg bg-neutral" />
          ))}
        </div>
      </div>
    </div>
  );
}
