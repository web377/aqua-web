import { describe, expect, it } from "vitest";
import {
  POR_PAGINA,
  disponibilidad,
  filtrarProductos,
  leerFiltros,
  urlProductos,
} from "./filtros-productos";
import type { ProductoAdmin } from "./productos";

const FECHA = "2026-01-01T00:00:00Z";

function producto(
  nombre: string,
  disponibles: boolean[],
  extra: Partial<ProductoAdmin> = {},
  precio: number | null = 1000,
): ProductoAdmin {
  return {
    id: nombre,
    nombre,
    descripcion: null,
    imagen_path: "foto.webp",
    publicado: true,
    destacado: false,
    actualizado_en: FECHA,
    lineas: { slug: "aseo", nombre: "Aseo" },
    variantes: disponibles.map((disponible, i) => ({
      id: `${nombre}-${i}`,
      codigo_ribi: `COD${nombre}${i}`,
      presentacion: "Litro",
      aroma: null,
      precio_cop: precio,
      disponible,
      actualizado_en: FECHA,
    })),
    ...extra,
  };
}

const todos = [
  producto("Cloro", [true, true], { destacado: true }, 3000),
  producto("Ácido", [false, false], { imagen_path: null }, null),
  producto("Jabón", [true, false], { publicado: false }, 2000),
  producto("Bomba", [true], { lineas: { slug: "piscinas", nombre: "Piscinas" } }, 9000),
];

const filtros = (parametros: Record<string, string> = {}) =>
  filtrarProductos(todos, leerFiltros(parametros));
const nombres = (parametros: Record<string, string> = {}) =>
  filtros(parametros).items.map((p) => p.nombre);

describe("disponibilidad", () => {
  it("distingue todas, algunas y ninguna", () => {
    expect(disponibilidad([{ disponible: true }])).toBe("disponible");
    expect(disponibilidad([{ disponible: true }, { disponible: false }])).toBe("parcial");
    expect(disponibilidad([{ disponible: false }])).toBe("agotado");
    expect(disponibilidad([])).toBeNull();
  });
});

describe("filtros de productos", () => {
  it("filtra por cada estado", () => {
    expect(nombres({ estado: "disponibles" })).toEqual(["Bomba", "Cloro"]);
    expect(nombres({ estado: "agotados" })).toEqual(["Ácido"]);
    expect(nombres({ estado: "parciales" })).toEqual(["Jabón"]);
    expect(nombres({ estado: "sin-foto" })).toEqual(["Ácido"]);
    expect(nombres({ estado: "ocultos" })).toEqual(["Jabón"]);
    expect(nombres({ estado: "destacados" })).toEqual(["Cloro"]);
  });

  it("combina estado con línea y búsqueda", () => {
    expect(nombres({ estado: "disponibles", linea: "aseo" })).toEqual(["Cloro"]);
    expect(nombres({ q: "acido" })).toEqual(["Ácido"]);
    expect(nombres({ estado: "agotados", q: "cloro" })).toEqual([]);
  });

  it("cuenta cada estado según la línea y la búsqueda", () => {
    expect(filtros().contadores).toEqual({
      todos: 4,
      disponibles: 2,
      agotados: 1,
      parciales: 1,
      "sin-foto": 1,
      ocultos: 1,
      destacados: 1,
    });
    // El estado elegido no cambia los contadores; la línea sí.
    expect(filtros({ linea: "aseo", estado: "ocultos" }).contadores.todos).toBe(3);
    expect(filtros({ linea: "aseo", estado: "ocultos" }).contadores.disponibles).toBe(1);
  });

  it("ordena por precio con los que no tienen al final", () => {
    expect(nombres({ orden: "precio" })).toEqual(["Jabón", "Cloro", "Bomba", "Ácido"]);
  });

  it("ordena por edición contando las presentaciones", () => {
    const editado = producto("Zeta", [true]);
    editado.variantes[0].actualizado_en = "2026-02-01T00:00:00Z";
    const { items } = filtrarProductos(
      [...todos, editado],
      leerFiltros({ orden: "editados" }),
    );
    expect(items[0].nombre).toBe("Zeta");
  });

  it("pagina de 25 y no se pasa de la última", () => {
    const muchos = Array.from({ length: POR_PAGINA + 1 }, (_, i) => producto(`P${i}`, [true]));
    const segunda = filtrarProductos(muchos, leerFiltros({ pagina: "9" }));
    expect(segunda.pagina).toBe(2);
    expect(segunda.totalPaginas).toBe(2);
    expect(segunda.items).toHaveLength(1);
  });

  it("ignora valores desconocidos en la URL", () => {
    expect(leerFiltros({ estado: "x", orden: "y", pagina: "-2" })).toEqual({
      q: "",
      linea: "",
      estado: "todos",
      orden: "nombre",
      pagina: 1,
    });
  });

  it("arma la URL sin los valores por defecto", () => {
    expect(urlProductos({ estado: "todos", orden: "nombre", pagina: 1 })).toBe("/admin/productos");
    expect(urlProductos({ q: "cloro", estado: "ocultos", pagina: 2 })).toBe(
      "/admin/productos?q=cloro&estado=ocultos&pagina=2",
    );
  });
});
