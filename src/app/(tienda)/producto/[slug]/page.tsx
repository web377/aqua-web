import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Check, ChevronRight } from "lucide-react";
import { business, whatsappUrl } from "@content/business";
import { RegistrarAlMostrar } from "@/components/analitica/RegistrarAlMostrar";
import { AgregarAlCarrito } from "@/components/carrito/AgregarAlCarrito";
import { ImagenProducto } from "@/components/catalogo/ImagenProducto";
import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import { retraso } from "@/components/inicio/estilos";
import { Cargando, Hueso } from "@/components/ui/Esqueleto";
import { Etiquetas } from "@/components/ui/Etiquetas";
import { datosEstructurados, migasDePan } from "@/lib/catalogo/datos-estructurados";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";
import type { Producto, Variante } from "@/lib/catalogo/tipos";
import {
  aromasDe,
  elegirVariante,
  presentacionesPara,
  varianteAlCambiarAroma,
} from "@/lib/catalogo/variantes";
import { urlFoto } from "@/lib/imagenes/url";
import { formatCOP } from "@/lib/format";
import { jsonLd } from "@/lib/datos-negocio";
import { acotar, descripcionConEjemplos } from "@/lib/seo/descripcion";
import { metadatosDePagina } from "@/lib/seo/sitio";

async function buscarProducto(slug: string) {
  const { productos } = await obtenerCatalogo();
  return {
    productos,
    producto: productos.find((p) => p.slug === slug),
  };
}

// Se prerenderizan todas las fichas del catálogo. Un slug que no esté aquí se
// renderiza al pedirlo y, si no existe, responde con notFound().
export async function generateStaticParams() {
  const { productos } = await obtenerCatalogo();
  return productos.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/producto/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { producto } = await buscarProducto(slug);
  if (!producto) notFound();
  const presentaciones = [...new Set(producto.variantes.map((v) => v.presentacion))];
  return metadatosDePagina({
    titulo: producto.nombre,
    // Dentro del largo que aceptan los buscadores (Bing marca error si se pasa).
    descripcion: producto.descripcion
      ? acotar(producto.descripcion)
      : descripcionConEjemplos(
          `${producto.nombre} (${producto.linea.nombre}) en ${business.tradeName}, ${business.address.city}. Presentaciones`,
          presentaciones,
        ),
    ruta: `/producto/${producto.slug}`,
    imagen: urlFoto(producto.imagenPath),
  });
}

// params se lee fuera de Suspense a propósito: un slug que no existe debe
// responder 404 real, y con un Suspense encima la respuesta ya habría empezado
// con 200. Por eso se declara que esta ruta puede bloquear al navegar.
export const instant = false;

export default async function PaginaProducto({
  params,
  searchParams,
}: PageProps<"/producto/[slug]">) {
  // params y el catálogo se leen fuera de Suspense: así, un slug inexistente
  // responde 404 antes de empezar a enviar la página. Solo searchParams (la
  // variante elegida) se difiere dentro de Suspense.
  const { slug } = await params;
  const { productos, producto } = await buscarProducto(slug);
  if (!producto || producto.variantes.length === 0) notFound();

  const relacionados = productos
    .filter((p) => p.linea.slug === producto.linea.slug && p.slug !== producto.slug)
    .slice(0, 4);

  return (
    <main id="contenido" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
      <MigasDePan producto={producto} />

      <Suspense fallback={<EsqueletoFicha />}>
        <DetalleProducto producto={producto} searchParams={searchParams} />
      </Suspense>

      {relacionados.length > 0 && (
        <section aria-labelledby="mas-de-linea" className="mt-12">
          <h2 id="mas-de-linea" className="acento mb-5 text-2xl font-bold text-primary">
            Más de {producto.linea.nombre}
          </h2>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {relacionados.map((p, i) => (
              <TarjetaProducto key={p.slug} producto={p} revelar style={retraso(i)} />
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function MigasDePan({ producto }: { producto: Producto }) {
  const enlace =
    "inline-flex min-h-11 items-center text-primary underline underline-offset-2 hover:no-underline";
  return (
    <nav aria-label="Migas de pan" className="mb-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(
            migasDePan([
              {
                nombre: producto.linea.nombre,
                ruta: `/catalogo?linea=${producto.linea.slug}`,
              },
              { nombre: producto.nombre, ruta: `/producto/${producto.slug}` },
            ]),
          ),
        }}
      />
      <ol className="flex flex-wrap items-center gap-x-1 text-sm">
        <li>
          <Link href="/" className={enlace}>
            Inicio
          </Link>
        </li>
        <li aria-hidden="true">
          <ChevronRight className="size-4 text-gray-muted" />
        </li>
        <li>
          <Link
            href={`/catalogo?linea=${producto.linea.slug}`}
            className={enlace}
          >
            {producto.linea.nombre}
          </Link>
        </li>
        <li aria-hidden="true">
          <ChevronRight className="size-4 text-gray-muted" />
        </li>
        <li>
          <span aria-current="page" className="text-gray-text">
            {producto.nombre}
          </span>
        </li>
      </ol>
    </nav>
  );
}

function textoWhatsapp(producto: Producto, variante: Variante): string {
  const aroma = variante.aroma ? ` - ${variante.aroma}` : "";
  return `Hola, quiero información sobre ${producto.nombre} - ${variante.presentacion}${aroma} (código ${variante.codigo}).`;
}

// Chips de aroma y presentación: 40 px con mouse, 44 px en táctil.
const opcionBase =
  "inline-flex min-h-11 items-center gap-1 rounded-lg border px-3 text-sm con-mouse:min-h-10";
const opcionActiva = "border-primary bg-primary/10 font-semibold text-primary";
const opcionInactiva = "border-gray-muted hover:border-primary";
const tituloGrupo = "text-sm font-semibold text-ink";

async function DetalleProducto({
  producto,
  searchParams,
}: {
  producto: Producto;
  searchParams: PageProps<"/producto/[slug]">["searchParams"];
}) {
  const { v } = await searchParams;
  const codigo = Array.isArray(v) ? v[0] : v;
  const variante = elegirVariante(producto, codigo);
  if (!variante) return null;

  const aromas = aromasDe(producto);
  const presentaciones = presentacionesPara(producto, variante.aroma);
  const hrefVariante = (c: string) =>
    `/producto/${producto.slug}?v=${encodeURIComponent(c)}`;
  const sinPrecio = variante.precioCop === null;

  const enlaceWhatsapp = (
    <a
      href={whatsappUrl(textoWhatsapp(producto, variante))}
      target="_blank"
      rel="noopener noreferrer"
      className={`pulsable inline-flex min-h-11 w-full items-center justify-center rounded-lg px-5 text-center font-semibold ${
        sinPrecio
          ? "bg-primary text-white focus-visible:outline-primary"
          : "border border-primary bg-white text-primary"
      }`}
    >
      {sinPrecio ? "Consultar precio por WhatsApp" : "Preguntar por WhatsApp"}
      <span className="sr-only"> (se abre en una pestaña nueva)</span>
    </a>
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(datosEstructurados(producto, variante)) }}
      />
      {variante.precioCop !== null && (
        // La key repite el evento al elegir otra presentación.
        <RegistrarAlMostrar
          key={variante.codigo}
          nombre="view_item"
          productos={[
            {
              codigo: variante.codigo,
              nombre: producto.nombre,
              cantidad: 1,
              precioCop: variante.precioCop,
            },
          ]}
        />
      )}
      {/* Escritorio: imagen de máximo 480 px a la izquierda, fija al bajar;
          celular: imagen arriba. La información va en una sola columna
          alineada a la izquierda. */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:gap-12">
        {/* top-24: deja libre el encabezado fijo. */}
        <div className="w-full max-w-[480px] lg:sticky lg:top-24">
          <ImagenProducto
            lineaSlug={producto.linea.slug}
            foto={producto.imagenPath}
            alt={producto.nombre}
            tamanos="(min-width: 528px) 480px, 100vw"
            principal
            className="rounded-2xl border border-gray-line"
          />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Etiquetas nuevo={producto.nuevo} destacado={producto.destacado} />
              <p className="text-sm text-gray-text">{producto.linea.nombre}</p>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-primary md:text-3xl">
              {producto.nombre}
            </h1>
          </div>

          <div className="flex flex-col gap-1">
            {sinPrecio ? (
              <p className="text-2xl font-bold text-brand-red">Consultar precio</p>
            ) : (
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-3xl font-bold tabular-nums text-brand-red">
                  {formatCOP(variante.precioCop as number)}
                </span>
                <span className="text-sm text-gray-text">IVA incluido</span>
              </p>
            )}
            <p className="text-sm text-gray-text">
              Código {variante.codigo} ·{" "}
              <span
                className={`font-semibold ${
                  variante.disponible ? "text-green-800" : "text-brand-red"
                }`}
              >
                {variante.disponible ? "Disponible" : "Agotado"}
              </span>
            </p>
          </div>

          <hr className="border-gray-line" />

          {aromas.length > 0 && (
            <div role="group" aria-labelledby="grupo-aroma" className="flex flex-col gap-2">
              <p id="grupo-aroma" className={tituloGrupo}>
                Aroma
              </p>
              <ul className="flex flex-wrap gap-2">
                {aromas.map((aroma) => {
                  const activo = variante.aroma === aroma;
                  const destino = varianteAlCambiarAroma(producto, variante, aroma);
                  return (
                    <li key={aroma}>
                      <Link
                        href={hrefVariante(destino.codigo)}
                        scroll={false}
                        aria-current={activo ? "true" : undefined}
                        className={`${opcionBase} ${
                          activo ? opcionActiva : `${opcionInactiva} text-ink`
                        }`}
                      >
                        {activo && <Check aria-hidden="true" className="size-3.5" />}
                        {aroma}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div role="group" aria-labelledby="grupo-presentacion" className="flex flex-col gap-2">
            <p id="grupo-presentacion" className={tituloGrupo}>
              Presentación
            </p>
            <ul className="flex flex-wrap gap-2">
              {presentaciones.map((opcion) => {
                const activa = opcion.codigo === variante.codigo;
                return (
                  <li key={opcion.codigo}>
                    <Link
                      href={hrefVariante(opcion.codigo)}
                      scroll={false}
                      aria-current={activa ? "true" : undefined}
                      className={`${opcionBase} ${activa ? opcionActiva : opcionInactiva} ${
                        opcion.disponible ? (activa ? "" : "text-ink") : "text-gray-muted line-through"
                      }`}
                    >
                      {activa && <Check aria-hidden="true" className="size-3.5" />}
                      {opcion.presentacion}
                      {!opcion.disponible && (
                        <span className="sr-only"> (agotado)</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex flex-col gap-2">
            {!sinPrecio &&
              (variante.disponible ? (
                // key: al cambiar de variante se reinicia la cantidad y el aviso.
                <AgregarAlCarrito
                  key={variante.codigo}
                  codigo={variante.codigo}
                  nombre={producto.nombre}
                  precioCop={variante.precioCop as number}
                />
              ) : (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-lg bg-gray-line px-5 font-semibold text-gray-text"
                >
                  Agotado
                </button>
              ))}
            {enlaceWhatsapp}
          </div>

          {producto.descripcion && (
            <section aria-labelledby="descripcion" className="flex flex-col gap-2">
              <h2 id="descripcion" className="text-base font-semibold text-ink">
                Descripción
              </h2>
              {/* Texto plano: se respetan sus saltos de línea. */}
              <p className="max-w-prose whitespace-pre-line text-ink">{producto.descripcion}</p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function EsqueletoFicha() {
  return (
    <Cargando
      texto="Cargando producto"
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:gap-12"
    >
      <Hueso className="aspect-square w-full max-w-[480px] rounded-2xl" />
      <div className="flex flex-col gap-6">
        <div className="space-y-2">
          <Hueso className="h-4 w-32" />
          <Hueso className="h-9 w-3/4" />
        </div>
        <div className="space-y-2">
          <Hueso className="h-9 w-44" />
          <Hueso className="h-4 w-40" />
        </div>
        <div className="space-y-2">
          <Hueso className="h-4 w-24" />
          <div className="flex flex-wrap gap-2">
            <Hueso className="h-10 w-20 rounded-lg" />
            <Hueso className="h-10 w-20 rounded-lg" />
            <Hueso className="h-10 w-20 rounded-lg" />
          </div>
        </div>
        <div className="space-y-2">
          <Hueso className="h-11 w-full rounded-lg" />
          <Hueso className="h-11 w-full rounded-lg" />
        </div>
      </div>
    </Cargando>
  );
}
