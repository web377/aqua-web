import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EditorProducto } from "@/components/admin/EditorProducto";
import { requerirAdmin } from "@/lib/admin/acceso";
import { obtenerProductoAdmin } from "@/lib/admin/productos";
import { esUuid } from "@/lib/admin/validar";
import { formatCOP } from "@/lib/format";
import { urlFoto } from "@/lib/imagenes/url";

export const metadata: Metadata = { title: "Editar producto · Panel" };

export const instant = false;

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

      <EditorProducto
        key={producto.id}
        id={producto.id}
        nombre={producto.nombre}
        foto={urlFoto(producto.imagen_path)}
        descripcion={producto.descripcion ?? ""}
        publicado={producto.publicado}
        variantes={producto.variantes.map((v) => ({
          id: v.id,
          codigo: v.codigo_ribi,
          etiqueta: [v.presentacion, v.aroma].filter(Boolean).join(" · "),
          precio: v.precio_cop === null ? "Sin precio" : formatCOP(v.precio_cop),
          disponible: v.disponible,
          inactivaEnRibi: v.ribi_activa === false,
        }))}
      />
    </>
  );
}
