import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import type { Linea, Producto, Variante } from "./tipos";

type FilaVariante = {
  codigo_ribi: string;
  presentacion: string;
  aroma: string | null;
  precio_cop: number | null;
  disponible: boolean;
  orden: number;
  actualizado_en: string;
};

type FilaProducto = {
  actualizado_en: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  imagen_path: string | null;
  destacado: boolean;
  nuevo: boolean;
  orden_destacado: number;
  /** No viene mientras no se aplique la migración 0008. */
  orden_nuevo?: number;
  variantes: FilaVariante[];
};

type FilaLinea = {
  actualizado_en: string;
  slug: string;
  nombre: string;
  orden: number;
  productos: FilaProducto[];
};

export async function obtenerCatalogo(): Promise<{
  lineas: Linea[];
  productos: Producto[];
}> {
  "use cache";
  cacheLife("hours");
  // El panel y el cron invalidan la etiqueta "catalogo" para no esperar a que
  // venza la hora. El script de precios corre fuera de Next y no puede hacerlo.
  cacheTag("catalogo");

  const supabase = crearClientePublico();
  // productos(*): así la tienda sigue compilando y funcionando antes y después
  // de la migración 0008, que agrega orden_nuevo.
  // Una sola consulta anidada: las políticas RLS ya dejan solo líneas activas,
  // productos publicados y sus variantes.
  const { data, error } = await supabase
    .from("lineas")
    .select(
      "slug, nombre, orden, actualizado_en, productos(*, variantes(codigo_ribi, presentacion, aroma, precio_cop, disponible, orden, actualizado_en))",
    )
    .order("orden")
    .order("nombre", { referencedTable: "productos" })
    .order("orden", { referencedTable: "productos.variantes" });

  // Un error no se convierte en listas vacías: la página mostraría un
  // catálogo vacío como si fuera cierto.
  if (error) {
    throw new Error(`No se pudo leer el catálogo: ${error.message}`);
  }

  const filas = data as unknown as FilaLinea[];
  const lineas: Linea[] = filas.map(({ slug, nombre, orden, actualizado_en }) => ({
    slug,
    nombre,
    orden,
    actualizadoEn: actualizado_en,
  }));
  const productos: Producto[] = filas
    .flatMap((linea) =>
      // La política de la base oculta las variantes inactivas en Ribi: si no
      // queda ninguna, el producto tampoco se muestra.
      linea.productos.filter((p) => p.variantes.length > 0).map(
        (producto): Producto => ({
          slug: producto.slug,
          nombre: producto.nombre,
          descripcion: producto.descripcion,
          imagenPath: producto.imagen_path,
          destacado: producto.destacado,
          nuevo: producto.nuevo,
          ordenDestacado: producto.orden_destacado,
          ordenNuevo: producto.orden_nuevo ?? producto.orden_destacado,
          linea: { slug: linea.slug, nombre: linea.nombre },
          actualizadoEn: [producto, ...producto.variantes]
            .map((fila) => fila.actualizado_en)
            .reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a)),
          variantes: producto.variantes.map(
            (variante): Variante => ({
              codigo: variante.codigo_ribi,
              presentacion: variante.presentacion,
              aroma: variante.aroma,
              precioCop: variante.precio_cop,
              disponible: variante.disponible,
              orden: variante.orden,
            }),
          ),
        }),
      ),
    )
    // Orden global por nombre, no solo dentro de cada línea.
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return { lineas, productos };
}
