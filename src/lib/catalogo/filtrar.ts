import type { Producto } from "./tipos";

export const ORDENES = ["nombre", "precio-asc", "precio-desc"] as const;
export type Orden = (typeof ORDENES)[number];

export const PRODUCTOS_POR_PAGINA = 24;

export type FiltrosCatalogo = {
  /** Slug de la línea. */
  linea?: string;
  q?: string;
  orden?: Orden;
  pagina?: number;
};

export type ResultadoCatalogo = {
  items: Producto[];
  total: number;
  pagina: number;
  totalPaginas: number;
};

/** Menor precioCop no nulo entre las variantes; null si ninguna tiene precio. */
export function precioDesde(producto: Producto): number | null {
  let menor: number | null = null;
  for (const variante of producto.variantes) {
    if (
      variante.precioCop !== null &&
      (menor === null || variante.precioCop < menor)
    ) {
      menor = variante.precioCop;
    }
  }
  return menor;
}

// Sin mayúsculas ni tildes: "Ácido" y "acido" son lo mismo al buscar.
function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Coincidencia por nombre o por parte de un código. La usan /catalogo y las
 * sugerencias del encabezado para que den los mismos resultados. Una consulta
 * vacía coincide con todo.
 */
export function coincideBusqueda(
  nombre: string,
  codigos: string[],
  consulta: string,
): boolean {
  const q = normalizar(consulta.trim());
  return (
    q === "" ||
    normalizar(nombre).includes(q) ||
    codigos.some((codigo) => normalizar(codigo).includes(q))
  );
}

function porNombre(a: Producto, b: Producto): number {
  return a.nombre.localeCompare(b.nombre, "es");
}

export function filtrarCatalogo(
  productos: Producto[],
  filtros: FiltrosCatalogo = {},
): ResultadoCatalogo {
  let resultado = productos;

  if (filtros.linea) {
    resultado = resultado.filter((p) => p.linea.slug === filtros.linea);
  }

  const q = (filtros.q ?? "").trim();
  if (q !== "") {
    resultado = resultado.filter((p) =>
      coincideBusqueda(
        p.nombre,
        p.variantes.map((v) => v.codigo),
        q,
      ),
    );
  }

  const orden = filtros.orden ?? "nombre";
  const ordenado = [...resultado];
  if (orden === "nombre") {
    ordenado.sort(porNombre);
  } else {
    const signo = orden === "precio-asc" ? 1 : -1;
    ordenado.sort((a, b) => {
      const precioA = precioDesde(a);
      const precioB = precioDesde(b);
      // Sin precio siempre al final, en los dos órdenes de precio.
      if (precioA === null && precioB === null) return porNombre(a, b);
      if (precioA === null) return 1;
      if (precioB === null) return -1;
      if (precioA !== precioB) return (precioA - precioB) * signo;
      return porNombre(a, b);
    });
  }

  const total = ordenado.length;
  const totalPaginas = Math.max(1, Math.ceil(total / PRODUCTOS_POR_PAGINA));
  // Una página fuera de rango devuelve la última válida.
  const solicitada = Math.floor(filtros.pagina ?? 1);
  const pagina = Math.min(
    Math.max(Number.isFinite(solicitada) ? solicitada : 1, 1),
    totalPaginas,
  );
  const desde = (pagina - 1) * PRODUCTOS_POR_PAGINA;

  return {
    items: ordenado.slice(desde, desde + PRODUCTOS_POR_PAGINA),
    total,
    pagina,
    totalPaginas,
  };
}
