import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SearchX } from "lucide-react";
import { business } from "@content/business";
import { FiltrosCatalogo } from "@/components/catalogo/FiltrosCatalogo";
import { Paginacion } from "@/components/catalogo/Paginacion";
import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import { retraso } from "@/components/inicio/estilos";
import { Cargando, Hueso, TarjetasEsqueleto } from "@/components/ui/Esqueleto";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import {
  ORDENES,
  filtrarCatalogo,
  type Orden,
} from "@/lib/catalogo/filtrar";
import { migasDePan } from "@/lib/catalogo/datos-estructurados";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";
import { jsonLd } from "@/lib/datos-negocio";
import { formatCOP } from "@/lib/format";
import { descripcionConEjemplos } from "@/lib/seo/descripcion";
import { metadatosDePagina } from "@/lib/seo/sitio";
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
  const [params, { lineas, productos }] = await Promise.all([
    searchParams,
    obtenerCatalogo(),
  ]);
  const { linea, q, pagina } = leerParametros(params, lineas);
  // El título de una línea lleva la ciudad: es como la gente la busca
  // ("aseo en Villavicencio"). La plantilla del layout agrega "| Aqua Suministros".
  const ciudad = business.address.city;
  const titulo = linea ? `${linea.nombre} en ${ciudad}` : `Productos en ${ciudad}`;
  // En una línea, la descripción nombra algunos de sus productos, los que quepan.
  const ejemplos = linea
    ? productos.filter((p) => p.linea.slug === linea.slug).map((p) => p.nombre)
    : [];
  // La canónica ignora el orden y la búsqueda; cada página del listado es suya.
  const consulta = new URLSearchParams();
  if (linea) consulta.set("linea", linea.slug);
  if (!q && pagina && pagina > 1) consulta.set("pagina", String(pagina));
  return metadatosDePagina({
    titulo,
    descripcion: descripcionConEjemplos(
      `${linea?.nombre ?? "Productos"} en ${business.tradeName}, ${ciudad}, con domicilio o recogida en tienda`,
      ejemplos,
    ),
    ruta: consulta.size ? `/catalogo?${consulta}` : "/catalogo",
  });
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
      {linea && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd(
              migasDePan([{ nombre: linea.nombre, ruta: `/catalogo?linea=${linea.slug}` }]),
            ),
          }}
        />
      )}
      <h1 className="acento mb-4 text-3xl font-bold text-primary">
        {linea?.nombre ?? "Productos"}
      </h1>
      {/* Respuesta directa para quien llega buscando la línea: qué hay, dónde y
          cómo llega. Solo datos del sistema (conteo, dirección, umbral). */}
      {linea && !q && (
        <p className="mb-6 max-w-[70ch] text-gray-text">
          {resultado.total} {resultado.total === 1 ? "producto" : "productos"} de{" "}
          {linea.nombre.toLowerCase()} en {business.tradeName}, {business.address.city}.
          Compra en línea con domicilio en {business.address.city} (gratis desde{" "}
          {formatCOP(business.domicilioGratisDesde)},{" "}
          <Link
            href="/legal/terminos#domicilios-en-villavicencio"
            className="underline underline-offset-2 hover:no-underline"
          >
            aplican términos y condiciones
          </Link>
          ), recoge en la tienda de la {business.address.street} o pide envío a otras ciudades.
        </p>
      )}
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
        <EstadoVacio
          Icono={SearchX}
          mensaje="No encontramos productos con esos filtros."
          detalle="Prueba con otra palabra o con otra línea."
        >
          <Link href="/catalogo" className={botonVacio}>
            Ver todos los productos
          </Link>
        </EstadoVacio>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {resultado.items.map((producto, i) => (
              <TarjetaProducto
                key={producto.slug}
                producto={producto}
                revelar
                style={retraso(i % 4)}
              />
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
    <Cargando texto="Cargando productos">
      <Hueso className="mb-6 h-9 w-48" />
      <Hueso className="mb-6 h-11 w-full md:hidden" />
      <div className="mb-6 hidden gap-4 md:grid md:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <Hueso className="h-4 w-20" />
            <Hueso className="h-11 w-full" />
          </div>
        ))}
        <Hueso className="h-11 w-24" />
      </div>
      <TarjetasEsqueleto cantidad={8} />
    </Cargando>
  );
}
