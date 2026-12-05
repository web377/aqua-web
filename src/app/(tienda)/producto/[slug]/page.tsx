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
    descripcion:
      producto.descripcion ??
      `${producto.nombre} (${producto.linea.nombre}) en ${business.tradeName}, ${business.address.city}. Presentaciones: ${presentaciones.join(", ")}.`,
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

const opcionBase =
  "inline-flex min-h-11 items-center gap-1.5 rounded-2xl border px-4 py-2 text-base";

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
      className={
        sinPrecio
          ? "pulsable inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-primary px-5 py-2 text-center font-semibold text-white focus-visible:outline-primary sm:w-auto"
          : "pulsable inline-flex min-h-11 w-full items-center justify-center rounded-2xl border border-primary px-5 py-2 text-center font-semibold text-primary sm:w-auto"
      }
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
      <div className="grid gap-8 lg:grid-cols-2">
        <ImagenProducto
          lineaSlug={producto.linea.slug}
          foto={producto.imagenPath}
          alt={producto.nombre}
          tamanos="(min-width: 1280px) 608px, (min-width: 1024px) 50vw, 100vw"
          principal
          // self-start: la columna de texto no debe estirar el recuadro.
          className="self-start rounded-lg border border-gray-line"
        />

        <div className="flex flex-col gap-5">
          <div>
            <Etiquetas nuevo={producto.nuevo} destacado={producto.destacado} className="mb-2" />
            <p className="text-sm text-gray-text">{producto.linea.nombre}</p>
            <h1 className="text-3xl font-bold text-primary">{producto.nombre}</h1>
          </div>

          {aromas.length > 0 && (
            <div role="group" aria-labelledby="grupo-aroma">
              <p id="grupo-aroma" className="mb-2 font-semibold">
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
                          activo
                            ? "border-primary bg-neutral font-semibold text-primary"
                            : "border-gray-muted text-ink hover:border-primary"
                        }`}
                      >
                        {activo && <Check aria-hidden="true" className="size-4" />}
                        {aroma}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div role="group" aria-labelledby="grupo-presentacion">
            <p id="grupo-presentacion" className="mb-2 font-semibold">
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
                      className={`${opcionBase} ${
                        activa
                          ? "border-primary bg-neutral font-semibold text-primary"
                          : "border-gray-muted hover:border-primary"
                      } ${opcion.disponible ? "text-ink" : "text-gray-muted line-through"}`}
                    >
                      {activa && <Check aria-hidden="true" className="size-4" />}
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

          <div>
            {sinPrecio ? (
              <p className="text-2xl font-bold text-brand-red">Consultar precio</p>
            ) : (
              <p className="text-3xl font-bold tabular-nums text-brand-red">
                {formatCOP(variante.precioCop as number)}{" "}
                <span className="text-base font-normal text-gray-text">
                  IVA incluido
                </span>
              </p>
            )}
            <p className="mt-1 text-sm text-gray-text">Código: {variante.codigo}</p>
            <p
              className={`mt-1 font-semibold ${
                variante.disponible ? "text-ink" : "text-brand-red"
              }`}
            >
              {variante.disponible ? "Disponible" : "Agotado"}
            </p>
          </div>

          <div className="flex flex-col items-start gap-3">
            {sinPrecio ? (
              enlaceWhatsapp
            ) : (
              <>
                {variante.disponible ? (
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
                    className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-2xl bg-gray-line px-5 py-2 font-semibold text-gray-text sm:w-auto"
                  >
                    Agotado
                  </button>
                )}
                {enlaceWhatsapp}
              </>
            )}
          </div>

          {producto.descripcion && (
            <section aria-labelledby="descripcion">
              <h2 id="descripcion" className="acento mb-3 text-xl font-bold text-primary">
                Descripción
              </h2>
              {/* Texto plano: se respetan sus saltos de línea. */}
              <p className="whitespace-pre-line text-ink">{producto.descripcion}</p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function EsqueletoFicha() {
  return (
    <Cargando texto="Cargando producto" className="grid gap-8 lg:grid-cols-2">
      <Hueso className="aspect-square self-start rounded-lg" />
      <div className="flex flex-col gap-5">
        <div className="space-y-2">
          <Hueso className="h-4 w-32" />
          <Hueso className="h-9 w-3/4" />
        </div>
        <div className="space-y-2">
          <Hueso className="h-5 w-28" />
          <div className="flex flex-wrap gap-2">
            <Hueso className="h-11 w-24 rounded-2xl" />
            <Hueso className="h-11 w-24 rounded-2xl" />
            <Hueso className="h-11 w-24 rounded-2xl" />
          </div>
        </div>
        <div className="space-y-2">
          <Hueso className="h-9 w-44" />
          <Hueso className="h-4 w-28" />
        </div>
        <Hueso className="h-11 w-40 rounded-2xl" />
        <Hueso className="h-11 w-full rounded-2xl sm:w-48" />
        <Hueso className="h-11 w-full rounded-2xl sm:w-52" />
      </div>
    </Cargando>
  );
}
