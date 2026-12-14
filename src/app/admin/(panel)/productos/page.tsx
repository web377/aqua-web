import type { Metadata } from "next";
import Link from "next/link";
import { Plus, SearchX } from "lucide-react";
import { BuscadorProductos } from "@/components/admin/BuscadorProductos";
import { ListaProductos, type FilaProducto } from "@/components/admin/ListaProductos";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import { requerirAdmin } from "@/lib/admin/acceso";
import {
  ESTADOS,
  ORDENES_ADMIN,
  filtrarProductos,
  leerFiltros,
  precioMinimo,
  urlProductos,
} from "@/lib/admin/filtros-productos";
import { listarProductosAdmin } from "@/lib/admin/productos";
import { formatCOP } from "@/lib/format";
import { urlFoto } from "@/lib/imagenes/url";

export const metadata: Metadata = { title: "Productos · Panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

const campo =
  "min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink";
const pagina =
  "pulsable inline-flex min-h-11 items-center rounded-md border border-primary bg-white px-4 font-semibold text-primary";

export default async function PaginaProductos({
  searchParams,
}: PageProps<"/admin/productos">) {
  await requerirAdmin();
  const filtros = leerFiltros(await searchParams);

  const todos = await listarProductosAdmin();
  const lineas = [
    ...new Map(todos.map((p) => [p.lineas.slug, p.lineas.nombre])),
  ].sort((a, b) => a[1].localeCompare(b[1], "es"));
  const resultado = filtrarProductos(todos, filtros);
  const filas: FilaProducto[] = resultado.items.map((p) => {
    const precio = precioMinimo(p);
    return {
      id: p.id,
      nombre: p.nombre,
      linea: p.lineas.nombre,
      foto: urlFoto(p.imagen_path),
      precio: precio === null ? null : formatCOP(precio),
      publicado: p.publicado,
      destacado: p.destacado,
      variantes: p.variantes.map((v) => ({
        id: v.id,
        etiqueta: [
          v.presentacion,
          v.aroma,
          `código ${v.codigo_ribi}`,
          v.ribi_activa === false && "Inactiva en Ribi",
        ]
          .filter(Boolean)
          .join(" · "),
        disponible: v.disponible,
      })),
    };
  });

  const { q, linea, estado, orden } = filtros;
  const hayFiltros = Boolean(q || linea || estado !== "todos" || orden !== "nombre");
  const clave = `${q}|${linea}|${estado}|${orden}`;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="acento text-3xl font-bold tracking-tight text-primary">Productos</h1>
        <Link
          href="/admin/productos/agregar"
          className="pulsable inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
        >
          <Plus aria-hidden="true" className="size-5" />
          Agregar desde Ribi
        </Link>
      </div>

      {/* Formulario GET: los filtros quedan en la URL. */}
      <form
        // La key repone los valores al limpiar los filtros con el enlace.
        key={clave}
        action="/admin/productos"
        method="get"
        role="search"
        className="mb-4 flex flex-wrap items-end gap-4"
      >
        {estado !== "todos" && <input type="hidden" name="estado" value={estado} />}
        <div className="w-full sm:w-72">
          <label htmlFor="buscar-producto" className="mb-1 block text-sm font-semibold">
            Nombre o código
          </label>
          <BuscadorProductos
            filtros={filtros}
            productos={todos.map((p) => {
              const precio = precioMinimo(p);
              return {
                id: p.id,
                nombre: p.nombre,
                codigos: p.variantes.map((v) => v.codigo_ribi),
                foto: urlFoto(p.imagen_path),
                precio: precio === null ? null : formatCOP(precio),
              };
            })}
          />
        </div>
        <div className="w-full sm:w-60">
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
        <div className="w-full sm:w-56">
          <label htmlFor="orden-producto" className="mb-1 block text-sm font-semibold">
            Ordenar por
          </label>
          <select id="orden-producto" name="orden" defaultValue={orden} className={campo}>
            {ORDENES_ADMIN.map((o) => (
              <option key={o.id} value={o.id}>
                {o.texto}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="pulsable inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
        >
          Aplicar
        </button>
        {hayFiltros && (
          <Link
            href="/admin/productos"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2"
          >
            Limpiar filtros
          </Link>
        )}
      </form>

      <nav aria-label="Filtrar por estado" className="mb-4">
        <ul className="flex flex-wrap gap-2">
          {ESTADOS.map((e) => {
            const activo = e.id === estado;
            return (
              <li key={e.id}>
                <Link
                  href={urlProductos({ q, linea, orden, estado: e.id })}
                  prefetch={false}
                  aria-current={activo ? "true" : undefined}
                  className={`pulsable inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${
                    activo
                      ? "border-primary bg-primary text-white"
                      : "border-gray-line bg-white text-primary hover:border-primary"
                  }`}
                >
                  {e.texto}
                  <span
                    className={`rounded-full px-2 tabular-nums ${
                      activo ? "bg-white text-primary" : "bg-neutral text-gray-text"
                    }`}
                  >
                    {resultado.contadores[e.id]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <p className="mb-3 text-sm tabular-nums text-gray-text">
        {resultado.total} de {todos.length} productos
      </p>

      {filas.length === 0 ? (
        <div className="rounded-2xl border border-gray-line bg-white">
          <EstadoVacio Icono={SearchX} mensaje="No encontramos productos con esos filtros.">
            <Link href="/admin/productos" className={botonVacio}>
              Ver todos los productos
            </Link>
          </EstadoVacio>
        </div>
      ) : (
        // La key vacía la selección al cambiar de filtros o de página: las
        // acciones masivas solo tocan lo que se está viendo.
        <div key={`${clave}|${resultado.pagina}`} className="aparecer">
          <ListaProductos filas={filas} />
        </div>
      )}

      {resultado.totalPaginas > 1 && (
        <nav
          aria-label="Páginas de productos"
          className="mt-5 flex flex-wrap items-center justify-center gap-3"
        >
          {resultado.pagina > 1 && (
            <Link href={urlProductos({ ...filtros, pagina: resultado.pagina - 1 })} className={pagina}>
              Anterior
            </Link>
          )}
          <span className="tabular-nums text-gray-text">
            Página {resultado.pagina} de {resultado.totalPaginas}
          </span>
          {resultado.pagina < resultado.totalPaginas && (
            <Link href={urlProductos({ ...filtros, pagina: resultado.pagina + 1 })} className={pagina}>
              Siguiente
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
