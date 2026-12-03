import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EditorProducto } from "@/components/admin/EditorProducto";
import { FotoProducto } from "@/components/admin/FotoProducto";
import { requerirAdmin } from "@/lib/admin/acceso";
import { obtenerProductoAdmin } from "@/lib/admin/productos";
import { esUuid } from "@/lib/admin/validar";
import { formatCOP } from "@/lib/format";
import { urlFoto } from "@/lib/imagenes/url";

export const metadata: Metadata = { title: "Editar producto · Panel" };

export const instant = false;

const tarjeta = "rounded-2xl border border-gray-line bg-white p-5 shadow-suave";
const tituloTarjeta = "mb-4 text-lg font-bold text-primary";

export default async function PaginaEditarProducto({
  params,
}: PageProps<"/admin/productos/[id]">) {
  await requerirAdmin();
  const { id } = await params;
  const producto = esUuid(id) ? await obtenerProductoAdmin(id) : null;
  if (!producto) notFound();

  return (
    <>
      <Link
        href="/admin/productos"
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-2"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver a productos
      </Link>
      <header className="mb-6 mt-2">
        <h1 className="acento text-2xl font-bold tracking-tight text-primary md:text-3xl">
          {producto.nombre}
        </h1>
        <p className="text-gray-text">{producto.lineas.nombre}</p>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="titulo-codigos" data-revelar className={tarjeta}>
            <h2 id="titulo-codigos" className={tituloTarjeta}>
              Códigos y precios
            </h2>
            <p className="mb-3 text-sm text-gray-text">
              Solo lectura: nombre, códigos y precios vienen del catálogo y de
              Ribisoft.
            </p>
            <ul className="divide-y divide-gray-line border-y border-gray-line">
              {producto.variantes.map((v) => (
                <li key={v.id} className="flex flex-wrap justify-between gap-x-4 py-2">
                  <span>
                    <span className="font-semibold">{v.codigo_ribi}</span>
                    {" · "}
                    {[v.presentacion, v.aroma].filter(Boolean).join(" · ")}
                  </span>
                  <span className="tabular-nums">
                    {v.precio_cop === null ? "Sin precio" : formatCOP(v.precio_cop)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="titulo-datos" data-revelar className={tarjeta}>
            <h2 id="titulo-datos" className={tituloTarjeta}>
              Datos en la tienda
            </h2>
            <EditorProducto
              key={producto.id}
              id={producto.id}
              descripcion={producto.descripcion ?? ""}
              publicado={producto.publicado}
              variantes={producto.variantes.map((v) => ({
                id: v.id,
                etiqueta: [v.presentacion, v.aroma, `código ${v.codigo_ribi}`]
                  .filter(Boolean)
                  .join(" · "),
                disponible: v.disponible,
              }))}
            />
          </section>
        </div>

        <section aria-labelledby="titulo-foto" data-revelar className={tarjeta}>
          <h2 id="titulo-foto" className={tituloTarjeta}>
            Foto
          </h2>
          <FotoProducto
            key={producto.id}
            id={producto.id}
            nombre={producto.nombre}
            url={urlFoto(producto.imagen_path)}
          />
        </section>
      </div>
    </>
  );
}
