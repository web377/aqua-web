import { describe, expect, it } from "vitest";
import {
  PRODUCTOS_POR_PAGINA,
  coincideBusqueda,
  filtrarCatalogo,
  precioDesde,
} from "./filtrar";
import type { Producto, Variante } from "./tipos";

function variante(parcial: Partial<Variante> = {}): Variante {
  return {
    codigo: "X001",
    presentacion: "Unidad",
    aroma: null,
    precioCop: 1000,
    disponible: true,
    orden: 0,
    ...parcial,
  };
}

function producto(
  nombre: string,
  opciones: {
    linea?: string;
    precios?: (number | null)[];
    codigos?: string[];
  } = {},
): Producto {
  const { linea = "piscinas", precios = [1000], codigos } = opciones;
  return {
    slug: nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    nombre,
    descripcion: null,
    imagenPath: null,
    destacado: false,
    nuevo: false,
    ordenDestacado: 0,
    ordenNuevo: 0,
    linea: { slug: linea, nombre: linea },
    variantes: precios.map((precioCop, i) =>
      variante({
        codigo: codigos?.[i] ?? `${nombre.slice(0, 3).toUpperCase()}${i}`,
        presentacion: `P${i}`,
        precioCop,
        orden: i,
      }),
    ),
  };
}

const catalogo: Producto[] = [
  producto("Cloro granulado", { linea: "piscinas", precios: [30000, 15000] }),
  producto("Ácido muriático", {
    linea: "quimicos",
    precios: [8000],
    codigos: ["AC003"],
  }),
  producto("Bomba", { linea: "piscinas", precios: [null] }),
  producto("Jabón líquido", { linea: "aseo", precios: [5000, 12000] }),
  producto("Aromatizante", { linea: "aseo", precios: [null, null] }),
];

const nombres = (items: Producto[]) => items.map((p) => p.nombre);

describe("precioDesde", () => {
  it("devuelve el menor precio no nulo", () => {
    expect(precioDesde(producto("A", { precios: [30000, null, 15000] }))).toBe(
      15000,
    );
  });

  it("devuelve null si ninguna variante tiene precio", () => {
    expect(precioDesde(producto("A", { precios: [null, null] }))).toBeNull();
  });
});

describe("coincideBusqueda", () => {
  const coincide = (consulta: string) =>
    coincideBusqueda("Ácido muriático", ["AC003", "AC010"], consulta);

  it("ignora las tildes en el nombre y en la consulta", () => {
    expect(coincide("acido muriatico")).toBe(true);
    expect(coincide("ÁCIDO")).toBe(true);
    expect(coincideBusqueda("Jabon", [], "jabón")).toBe(true);
  });

  it("ignora las mayúsculas", () => {
    expect(coincide("MURIÁTICO")).toBe(true);
    expect(coincide("ac003")).toBe(true);
  });

  it("encuentra un código parcial de cualquier variante", () => {
    expect(coincide("c00")).toBe(true);
    expect(coincide("010")).toBe(true);
    expect(coincide("AC9")).toBe(false);
  });

  it("recorta espacios; una consulta vacía coincide con todo", () => {
    expect(coincide("  muri  ")).toBe(true);
    expect(coincide("   ")).toBe(true);
  });

  it("no coincide si no está ni en el nombre ni en los códigos", () => {
    expect(coincide("cloro")).toBe(false);
  });
});

describe("filtrarCatalogo", () => {
  it("sin filtros devuelve todo ordenado por nombre", () => {
    const r = filtrarCatalogo(catalogo);
    expect(nombres(r.items)).toEqual([
      "Ácido muriático",
      "Aromatizante",
      "Bomba",
      "Cloro granulado",
      "Jabón líquido",
    ]);
    expect(r.total).toBe(5);
    expect(r.pagina).toBe(1);
    expect(r.totalPaginas).toBe(1);
  });

  describe("línea", () => {
    it("filtra por slug de línea", () => {
      const r = filtrarCatalogo(catalogo, { linea: "piscinas" });
      expect(nombres(r.items)).toEqual(["Bomba", "Cloro granulado"]);
      expect(r.total).toBe(2);
    });

    it("una línea sin productos da una lista vacía", () => {
      const r = filtrarCatalogo(catalogo, { linea: "no-existe" });
      expect(r.items).toEqual([]);
      expect(r.total).toBe(0);
      expect(r.totalPaginas).toBe(1);
      expect(r.pagina).toBe(1);
    });
  });

  describe("búsqueda", () => {
    it("no distingue mayúsculas", () => {
      expect(nombres(filtrarCatalogo(catalogo, { q: "CLORO" }).items)).toEqual([
        "Cloro granulado",
      ]);
    });

    it('"acido" encuentra "Ácido muriático"', () => {
      expect(nombres(filtrarCatalogo(catalogo, { q: "acido" }).items)).toEqual([
        "Ácido muriático",
      ]);
    });

    it("también funciona al revés: con tilde encuentra sin tilde", () => {
      expect(nombres(filtrarCatalogo(catalogo, { q: "jabón" }).items)).toEqual([
        "Jabón líquido",
      ]);
      expect(nombres(filtrarCatalogo(catalogo, { q: "jabon" }).items)).toEqual([
        "Jabón líquido",
      ]);
    });

    it('busca por código de variante ("ac003")', () => {
      expect(nombres(filtrarCatalogo(catalogo, { q: "ac003" }).items)).toEqual([
        "Ácido muriático",
      ]);
    });

    it("recorta espacios y, si queda vacío, no filtra", () => {
      expect(filtrarCatalogo(catalogo, { q: "   " }).total).toBe(5);
      expect(nombres(filtrarCatalogo(catalogo, { q: "  bomba " }).items)).toEqual(
        ["Bomba"],
      );
    });

    it("sin coincidencias devuelve vacío", () => {
      expect(filtrarCatalogo(catalogo, { q: "zzzz" }).total).toBe(0);
    });

    it("se combina con la línea", () => {
      const r = filtrarCatalogo(catalogo, { linea: "aseo", q: "jab" });
      expect(nombres(r.items)).toEqual(["Jabón líquido"]);
    });
  });

  describe("orden", () => {
    it('"nombre" ordena de la A a la Z', () => {
      const r = filtrarCatalogo(catalogo, { orden: "nombre" });
      expect(nombres(r.items)[0]).toBe("Ácido muriático");
      expect(nombres(r.items).at(-1)).toBe("Jabón líquido");
    });

    it('"precio-asc" ordena por el menor precio y deja sin precio al final', () => {
      const r = filtrarCatalogo(catalogo, { orden: "precio-asc" });
      expect(nombres(r.items)).toEqual([
        "Jabón líquido", // desde 5000
        "Ácido muriático", // 8000
        "Cloro granulado", // 15000
        "Aromatizante", // sin precio
        "Bomba", // sin precio
      ]);
    });

    it('"precio-desc" ordena de mayor a menor y deja sin precio al final', () => {
      const r = filtrarCatalogo(catalogo, { orden: "precio-desc" });
      expect(nombres(r.items)).toEqual([
        "Cloro granulado", // 15000
        "Ácido muriático", // 8000
        "Jabón líquido", // 5000
        "Aromatizante", // sin precio
        "Bomba", // sin precio
      ]);
    });

    it("desempata los precios iguales por nombre", () => {
      const r = filtrarCatalogo(
        [
          producto("Zeta", { precios: [100] }),
          producto("Alfa", { precios: [100] }),
        ],
        { orden: "precio-asc" },
      );
      expect(nombres(r.items)).toEqual(["Alfa", "Zeta"]);
    });
  });

  describe("paginación", () => {
    const muchos = Array.from({ length: 60 }, (_, i) =>
      producto(`Producto ${String(i + 1).padStart(2, "0")}`),
    );

    it("pagina de a 24", () => {
      expect(PRODUCTOS_POR_PAGINA).toBe(24);
      const r1 = filtrarCatalogo(muchos, { pagina: 1 });
      expect(r1.items).toHaveLength(24);
      expect(r1.totalPaginas).toBe(3);
      expect(r1.total).toBe(60);
      expect(r1.items[0].nombre).toBe("Producto 01");
    });

    it("la última página trae el resto", () => {
      const r = filtrarCatalogo(muchos, { pagina: 3 });
      expect(r.items).toHaveLength(12);
      expect(r.items[0].nombre).toBe("Producto 49");
      expect(r.pagina).toBe(3);
    });

    it("una página fuera de rango devuelve la última válida", () => {
      const r = filtrarCatalogo(muchos, { pagina: 99 });
      expect(r.pagina).toBe(3);
      expect(r.items).toHaveLength(12);
    });

    it("una página menor que 1 devuelve la primera", () => {
      expect(filtrarCatalogo(muchos, { pagina: 0 }).pagina).toBe(1);
      expect(filtrarCatalogo(muchos, { pagina: -4 }).pagina).toBe(1);
    });

    it("la página es 1 si no se indica", () => {
      expect(filtrarCatalogo(muchos).pagina).toBe(1);
    });
  });
});
