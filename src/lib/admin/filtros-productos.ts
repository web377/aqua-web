// Filtros, contadores, orden y paginación de /admin/productos. Sin acceso a
// datos: lo usan la página, la lista en el navegador y las pruebas.
import { coincideBusqueda } from "../catalogo/filtrar";
import type { ProductoAdmin } from "./productos";

export const ESTADOS = [
  { id: "todos", texto: "Todos" },
  { id: "disponibles", texto: "Disponibles" },
  { id: "agotados", texto: "Agotados" },
  { id: "parciales", texto: "Parcialmente agotados" },
  { id: "sin-foto", texto: "Sin foto" },
  { id: "ocultos", texto: "Ocultos" },
  { id: "destacados", texto: "Destacados" },
] as const;
export type EstadoFiltro = (typeof ESTADOS)[number]["id"];

export const ORDENES_ADMIN = [
  { id: "nombre", texto: "Nombre (A-Z)" },
  { id: "precio", texto: "Precio (menor a mayor)" },
  { id: "editados", texto: "Recién editados" },
] as const;
export type OrdenAdmin = (typeof ORDENES_ADMIN)[number]["id"];

export const POR_PAGINA = 25;

export type FiltrosAdmin = {
  q: string;
  linea: string;
  estado: EstadoFiltro;
  orden: OrdenAdmin;
  pagina: number;
};

type Parametros = Record<string, string | string[] | undefined>;

/** Lee la URL; lo que no se reconoce cae en el valor por defecto. */
export function leerFiltros(parametros: Parametros): FiltrosAdmin {
  const primero = (clave: string) => {
    const valor = parametros[clave];
    return (Array.isArray(valor) ? valor[0] : valor) ?? "";
  };
  const pagina = Number(primero("pagina"));
  return {
    q: primero("q").trim().slice(0, 100),
    linea: primero("linea"),
    estado: ESTADOS.find((e) => e.id === primero("estado"))?.id ?? "todos",
    orden: ORDENES_ADMIN.find((o) => o.id === primero("orden"))?.id ?? "nombre",
    pagina: Number.isInteger(pagina) && pagina > 0 ? pagina : 1,
  };
}

export function urlProductos(filtros: Partial<FiltrosAdmin>): string {
  const parametros = new URLSearchParams();
  if (filtros.q) parametros.set("q", filtros.q);
  if (filtros.linea) parametros.set("linea", filtros.linea);
  if (filtros.estado && filtros.estado !== "todos") parametros.set("estado", filtros.estado);
  if (filtros.orden && filtros.orden !== "nombre") parametros.set("orden", filtros.orden);
  if (filtros.pagina && filtros.pagina > 1) parametros.set("pagina", String(filtros.pagina));
  const consulta = parametros.toString();
  return consulta ? `/admin/productos?${consulta}` : "/admin/productos";
}

export type Disponibilidad = "disponible" | "parcial" | "agotado";

/** null si el producto no tiene presentaciones: no entra en ninguna. */
export function disponibilidad(
  variantes: readonly { disponible: boolean }[],
): Disponibilidad | null {
  if (variantes.length === 0) return null;
  const disponibles = variantes.filter((v) => v.disponible).length;
  if (disponibles === variantes.length) return "disponible";
  return disponibles === 0 ? "agotado" : "parcial";
}

const CUMPLE: Record<EstadoFiltro, (p: ProductoAdmin) => boolean> = {
  todos: () => true,
  disponibles: (p) => disponibilidad(p.variantes) === "disponible",
  agotados: (p) => disponibilidad(p.variantes) === "agotado",
  parciales: (p) => disponibilidad(p.variantes) === "parcial",
  "sin-foto": (p) => !p.imagen_path,
  ocultos: (p) => !p.publicado,
  destacados: (p) => p.destacado,
};

/** Menor precio entre las presentaciones; null si ninguna tiene. */
export function precioMinimo(p: ProductoAdmin): number | null {
  const precios = p.variantes.flatMap((v) => (v.precio_cop === null ? [] : [v.precio_cop]));
  return precios.length > 0 ? Math.min(...precios) : null;
}

// Cambiar la disponibilidad no toca la fila del producto: cuenta también la
// fecha de sus presentaciones.
function editadoEn(p: ProductoAdmin): number {
  return Math.max(
    Date.parse(p.actualizado_en),
    ...p.variantes.map((v) => Date.parse(v.actualizado_en)),
  );
}

function ordenar(productos: ProductoAdmin[], orden: OrdenAdmin): ProductoAdmin[] {
  const porNombre = (a: ProductoAdmin, b: ProductoAdmin) =>
    a.nombre.localeCompare(b.nombre, "es");
  return [...productos].sort((a, b) => {
    if (orden === "precio") {
      // Sin precio, al final.
      const precioA = precioMinimo(a) ?? Number.MAX_SAFE_INTEGER;
      const precioB = precioMinimo(b) ?? Number.MAX_SAFE_INTEGER;
      return precioA - precioB || porNombre(a, b);
    }
    if (orden === "editados") return editadoEn(b) - editadoEn(a) || porNombre(a, b);
    return porNombre(a, b);
  });
}

export function filtrarProductos(todos: ProductoAdmin[], filtros: FiltrosAdmin) {
  // Los contadores respetan la búsqueda y la línea, para que cada chip diga
  // cuántos se verán al elegirlo.
  const base = todos.filter(
    (p) =>
      coincideBusqueda(p.nombre, p.variantes.map((v) => v.codigo_ribi), filtros.q) &&
      (!filtros.linea || p.lineas.slug === filtros.linea),
  );
  const contadores = Object.fromEntries(
    ESTADOS.map((e) => [e.id, base.filter(CUMPLE[e.id]).length]),
  ) as Record<EstadoFiltro, number>;

  const filtrados = ordenar(base.filter(CUMPLE[filtros.estado]), filtros.orden);
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  // Una página que ya no existe (por ejemplo, tras ocultar) muestra la última.
  const pagina = Math.min(filtros.pagina, totalPaginas);
  return {
    items: filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA),
    total: filtrados.length,
    pagina,
    totalPaginas,
    contadores,
  };
}
