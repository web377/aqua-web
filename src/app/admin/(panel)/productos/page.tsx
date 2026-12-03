import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, SearchX } from "lucide-react";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import { requerirAdmin } from "@/lib/admin/acceso";
import { listarProductosAdmin } from "@/lib/admin/productos";
import { coincideBusqueda } from "@/lib/catalogo/filtrar";
import { urlFoto } from "@/lib/imagenes/url";

export const metadata: Metadata = { title: "Productos · Panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

const campo =
  "min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink";
const casilla = "inline-flex min-h-11 items-center gap-2 font-semibold";

export default async function PaginaProductos({
  searchParams,
}: PageProps<"/admin/productos">) {
  await requerirAdmin();
  const parametros = await searchParams;
  const primero = (valor: string | string[] | undefined) =>
    (Array.isArray(valor) ? valor[0] : valor) ?? "";
  const q = primero(parametros.q).trim().slice(0, 100);
  const linea = primero(parametros.linea);
  const sinFoto = primero(parametros.sin_foto) === "1";
  const noPublicado = primero(parametros.no_publicado) === "1";

  const todos = await listarProductosAdmin();
  const lineas = [
    ...new Map(todos.map((p) => [p.lineas.slug, p.lineas.nombre])),
  ].sort((a, b) => a[1].localeCompare(b[1], "es"));
  const productos = todos.filter(
    (p) =>
      coincideBusqueda(
        p.nombre,
        p.variantes.map((v) => v.codigo_ribi),
        q,
      ) &&
      (!linea || p.lineas.slug === linea) &&
      (!sinFoto || !p.imagen_path) &&
      (!noPublicado || !p.publicado),
  );

  return (
    <>
      <h1 className="acento mb-6 text-3xl font-bold tracking-tight text-primary">
        Productos
      </h1>

      {/* Formulario GET: los filtros quedan en la URL. */}
      <form
        // La key repone los valores al limpiar los filtros con el enlace.
        key={`${q}|${linea}|${sinFoto}|${noPublicado}`}
        action="/admin/productos"
        method="get"
        role="search"
        className="mb-4 flex flex-wrap items-end gap-4"
      >
        <div className="w-full sm:w-72">
          <label htmlFor="buscar-producto" className="mb-1 block text-sm font-semibold">
            Nombre o código
          </label>
          <input
            id="buscar-producto"
            name="q"
            type="search"
            defaultValue={q}
            autoComplete="off"
            maxLength={100}
            className={campo}
          />
        </div>
        <div className="w-full sm:w-64">
          <label htmlFor="filtro-linea" className="mb-1 block text-sm font-semibold">
            Línea
          </label>
          <select id="filtro-linea" name="linea" defaultValue={linea} className={campo}>
            <option value="">Todas</option>
            {lineas.map(([slug, nombre]) => (
              <option key={slug} value={slug}>
                {nombre}
              </option>
            ))}
          </select>
        </div>
        <label className={casilla}>
          <input type="checkbox" name="sin_foto" value="1" defaultChecked={sinFoto} className="size-5" />
          Sin foto
        </label>
        <label className={casilla}>
          <input type="checkbox" name="no_publicado" value="1" defaultChecked={noPublicado} className="size-5" />
          No publicado
        </label>
        <button
          type="submit"
          className="pulsable inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
        >
          Filtrar
        </button>
        {(q || linea || sinFoto || noPublicado) && (
          <Link
            href="/admin/productos"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2"
          >
            Limpiar filtros
          </Link>
        )}
      </form>

      <p className="mb-3 text-sm tabular-nums text-gray-text">
        {productos.length} de {todos.length} productos
      </p>

      {productos.length === 0 ? (
        <div className="rounded-2xl border border-gray-line bg-white">
          <EstadoVacio Icono={SearchX} mensaje="No hay productos con esos filtros.">
            <Link href="/admin/productos" className={botonVacio}>
              Ver todos los productos
            </Link>
          </EstadoVacio>
        </div>
      ) : (
        <ul className="divide-y divide-gray-line rounded-2xl border border-gray-line bg-white shadow-suave">
          {productos.map((p) => {
            const foto = urlFoto(p.imagen_path);
            return (
              <li key={p.id}>
                <Link
                  href={`/admin/productos/${p.id}`}
                  prefetch={false}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-neutral"
                >
                  <span className="relative inline-flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-line bg-white">
                    {foto ? (
                      <Image src={foto} alt="" fill sizes="56px" className="object-contain" />
                    ) : (
                      <ImageOff aria-hidden="true" className="size-6 text-gray-muted" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-primary">{p.nombre}</span>
                    <span className="block text-sm break-words text-gray-text">
                      {p.lineas.nombre} · {p.variantes.map((v) => v.codigo_ribi).join(", ")}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold">
                    {!p.publicado && <span className="block text-brand-red">No publicado</span>}
                    {!foto && <span className="block text-gray-text">Sin foto</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
