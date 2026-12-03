// Carga data/catalogo.json en Supabase (lineas, productos y variantes).
// Por defecto solo simula y muestra un resumen; con --aplicar escribe.
// Nunca borra filas ni toca precios, disponibilidad de variantes existentes,
// "activa", "publicado", "imagen_path" ni la descripción de productos que ya
// existen: esos datos se administran aparte (panel).
//
// Uso:  npm run catalogo:cargar            (simulación)
//       npm run catalogo:cargar -- --aplicar

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validarCatalogo } from "./catalogo.ts";
import type { Catalogo } from "./catalogo.ts";

const TAMANO_LOTE = 100;
// PostgREST devuelve como máximo 1000 filas por consulta: se lee por páginas.
const TAMANO_PAGINA = 1000;

// --- Filas tal como están en la base (solo las columnas necesarias) ---
type LineaDb = { id: string; slug: string; nombre: string; orden: number };
type ProductoDb = {
  id: string;
  slug: string;
  nombre: string;
  linea_id: string;
};
type VarianteDb = {
  id: string;
  codigo_ribi: string;
  producto_id: string;
  nombre_ribi: string;
  presentacion: string;
  aroma: string | null;
  orden: number;
};

// --- Filas deseadas, con referencias por slug (los id se resuelven al escribir) ---
type LineaDeseada = { slug: string; nombre: string; orden: number };
type ProductoDeseado = {
  slug: string;
  nombre: string;
  lineaSlug: string;
  descripcion: string;
};
type VarianteDeseada = {
  codigo_ribi: string;
  productoSlug: string;
  nombre_ribi: string;
  presentacion: string;
  aroma: string | null;
  disponible: boolean;
  orden: number;
};

type Plan<T> = { crear: T[]; actualizar: T[]; sinCambios: number };

type PlanCompleto = {
  lineas: Plan<LineaDeseada>;
  productos: Plan<ProductoDeseado>;
  variantes: Plan<VarianteDeseada>;
  productosSoloEnBase: string[];
  variantesSoloEnBase: string[];
};

type Existente = {
  lineas: LineaDb[];
  productos: ProductoDb[];
  variantes: VarianteDb[];
};

function describirError(error: {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
}): string {
  return [error.message, error.code, error.details, error.hint]
    .filter(Boolean)
    .join(" | ");
}

async function leerTabla<T>(
  supabase: SupabaseClient,
  tabla: string,
  columnas: string,
): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await supabase
      .from(tabla)
      .select(columnas)
      .order("id")
      .range(desde, desde + TAMANO_PAGINA - 1);
    if (error) {
      throw new Error(`No se pudo leer "${tabla}": ${describirError(error)}`);
    }
    filas.push(...(data as unknown as T[]));
    if (data.length < TAMANO_PAGINA) break;
  }
  return filas;
}

async function leerExistente(supabase: SupabaseClient): Promise<Existente> {
  return {
    lineas: await leerTabla<LineaDb>(supabase, "lineas", "id, slug, nombre, orden"),
    productos: await leerTabla<ProductoDb>(
      supabase,
      "productos",
      "id, slug, nombre, linea_id",
    ),
    variantes: await leerTabla<VarianteDb>(
      supabase,
      "variantes",
      "id, codigo_ribi, producto_id, nombre_ribi, presentacion, aroma, orden",
    ),
  };
}

function calcularPlan(catalogo: Catalogo, existente: Existente): PlanCompleto {
  // Lo que se decide aquí se aplica al escribir (ver reglas en cada tabla).
  const lineasDb = new Map(existente.lineas.map((l) => [l.slug, l]));
  const productosDb = new Map(existente.productos.map((p) => [p.slug, p]));
  const variantesDb = new Map(existente.variantes.map((v) => [v.codigo_ribi, v]));
  const slugLineaPorId = new Map(existente.lineas.map((l) => [l.id, l.slug]));
  const slugProductoPorId = new Map(existente.productos.map((p) => [p.id, p.slug]));

  const lineas: Plan<LineaDeseada> = { crear: [], actualizar: [], sinCambios: 0 };
  const productos: Plan<ProductoDeseado> = { crear: [], actualizar: [], sinCambios: 0 };
  const variantes: Plan<VarianteDeseada> = { crear: [], actualizar: [], sinCambios: 0 };

  // Líneas: en las existentes solo se actualizan nombre y orden. "activa"
  // nunca se envía: apagar o prender una línea es decisión del negocio, y el
  // archivo no debe reactivar algo que alguien ocultó a propósito.
  for (const linea of catalogo.lineas) {
    const actual = lineasDb.get(linea.slug);
    if (!actual) {
      lineas.crear.push(linea);
    } else if (actual.nombre !== linea.nombre || actual.orden !== linea.orden) {
      lineas.actualizar.push(linea);
    } else {
      lineas.sinCambios++;
    }
  }

  // Productos: en las existentes solo nombre y línea. La descripción del archivo
  // se usa al crear; después se edita en el panel y aquí no se pisa. Nunca
  // "publicado" ni "imagen_path": publicar y subir imágenes se hace aparte, y
  // enviarlos aquí podría despublicar o borrar la imagen de un producto.
  for (const producto of catalogo.productos) {
    const deseado: ProductoDeseado = {
      slug: producto.slug,
      nombre: producto.nombre,
      lineaSlug: producto.linea,
      descripcion: producto.descripcion,
    };
    const actual = productosDb.get(producto.slug);
    if (!actual) {
      productos.crear.push(deseado);
    } else if (
      actual.nombre !== producto.nombre ||
      slugLineaPorId.get(actual.linea_id) !== producto.linea
    ) {
      productos.actualizar.push(deseado);
    } else {
      productos.sinCambios++;
    }
  }

  // Variantes: "orden" es la posición dentro del producto (desde 0). Al crear
  // se envía "disponible" del archivo; en las existentes nunca se envía
  // "disponible" ni los precios (precio_cop, iva_porcentaje): vienen de
  // Ribisoft y el archivo no los trae, así que enviarlos los borraría o
  // pisaría lo sincronizado.
  for (const producto of catalogo.productos) {
    producto.variantes.forEach((variante, posicion) => {
      const deseada: VarianteDeseada = {
        codigo_ribi: variante.codigo,
        productoSlug: producto.slug,
        nombre_ribi: variante.nombreRibi,
        presentacion: variante.presentacion,
        aroma: variante.aroma,
        disponible: variante.disponible,
        orden: posicion,
      };
      const actual = variantesDb.get(variante.codigo);
      if (!actual) {
        variantes.crear.push(deseada);
      } else if (
        slugProductoPorId.get(actual.producto_id) !== producto.slug ||
        actual.nombre_ribi !== variante.nombreRibi ||
        actual.presentacion !== variante.presentacion ||
        actual.aroma !== variante.aroma ||
        actual.orden !== posicion
      ) {
        variantes.actualizar.push(deseada);
      } else {
        variantes.sinCambios++;
      }
    });
  }

  // Lo que está en la base y no en el archivo solo se informa: borrar podría
  // perder precios, imágenes o pedidos enlazados.
  const slugsArchivo = new Set(catalogo.productos.map((p) => p.slug));
  const codigosArchivo = new Set(
    catalogo.productos.flatMap((p) => p.variantes.map((v) => v.codigo)),
  );
  return {
    lineas,
    productos,
    variantes,
    productosSoloEnBase: existente.productos
      .map((p) => p.slug)
      .filter((slug) => !slugsArchivo.has(slug)),
    variantesSoloEnBase: existente.variantes
      .map((v) => v.codigo_ribi)
      .filter((codigo) => !codigosArchivo.has(codigo)),
  };
}

function imprimirResumen(plan: PlanCompleto): void {
  const linea = (nombre: string, p: Plan<unknown>) =>
    `${nombre.padEnd(10)} ${p.crear.length} a crear, ${p.actualizar.length} a actualizar, ${p.sinCambios} sin cambios`;
  console.log(linea("lineas:", plan.lineas));
  console.log(linea("productos:", plan.productos));
  console.log(linea("variantes:", plan.variantes));
  console.log("");
  console.log("En la base pero no en el archivo (no se borra nada):");
  console.log(
    `  productos: ${plan.productosSoloEnBase.length ? plan.productosSoloEnBase.join(", ") : "ninguno"}`,
  );
  console.log(
    `  variantes: ${plan.variantesSoloEnBase.length ? plan.variantesSoloEnBase.join(", ") : "ninguno"}`,
  );
}

async function escribirEnLotes(
  etiqueta: string,
  filas: object[],
  escribir: (lote: object[]) => PromiseLike<{
    error: { message: string; code?: string; details?: string; hint?: string } | null;
  }>,
): Promise<void> {
  for (let i = 0; i < filas.length; i += TAMANO_LOTE) {
    const lote = filas.slice(i, i + TAMANO_LOTE);
    const { error } = await escribir(lote);
    if (error) {
      // Lo ya escrito queda; volver a ejecutar es seguro porque el plan se
      // recalcula contra lo que ya existe.
      throw new Error(
        `Falló un lote de ${etiqueta} (filas ${i + 1} a ${i + lote.length}): ${describirError(error)}`,
      );
    }
  }
}

async function aplicar(
  supabase: SupabaseClient,
  plan: PlanCompleto,
): Promise<void> {
  // 1) Líneas. Crear con insert (si apareció una igual entre tanto, falla y no
  // pisa nada); actualizar con upsert por slug, que solo toca las columnas enviadas.
  await escribirEnLotes("lineas (crear)", plan.lineas.crear, (lote) =>
    supabase.from("lineas").insert(lote),
  );
  await escribirEnLotes("lineas (actualizar)", plan.lineas.actualizar, (lote) =>
    supabase.from("lineas").upsert(lote, { onConflict: "slug" }),
  );
  console.log(
    `lineas: ${plan.lineas.crear.length} creadas, ${plan.lineas.actualizar.length} actualizadas`,
  );

  // 2) Productos. Se vuelven a leer las líneas para conocer los id de las nuevas.
  const lineaIdPorSlug = new Map(
    (await leerTabla<LineaDb>(supabase, "lineas", "id, slug, nombre, orden")).map(
      (l) => [l.slug, l.id],
    ),
  );
  const filaProducto = (p: ProductoDeseado) => {
    const linea_id = lineaIdPorSlug.get(p.lineaSlug);
    if (!linea_id) throw new Error(`No se encontró la línea "${p.lineaSlug}".`);
    return {
      slug: p.slug,
      nombre: p.nombre,
      linea_id,
    };
  };
  await escribirEnLotes(
    "productos (crear)",
    plan.productos.crear.map((p) => ({
      ...filaProducto(p),
      descripcion: p.descripcion,
    })),
    (lote) => supabase.from("productos").insert(lote),
  );
  await escribirEnLotes(
    "productos (actualizar)",
    plan.productos.actualizar.map(filaProducto),
    (lote) => supabase.from("productos").upsert(lote, { onConflict: "slug" }),
  );
  console.log(
    `productos: ${plan.productos.crear.length} creados, ${plan.productos.actualizar.length} actualizados`,
  );

  // 3) Variantes. Se vuelven a leer los productos para conocer los id de los nuevos.
  const productoIdPorSlug = new Map(
    (
      await leerTabla<ProductoDb>(
        supabase,
        "productos",
        "id, slug, nombre, linea_id",
      )
    ).map((p) => [p.slug, p.id]),
  );
  const productoId = (slug: string) => {
    const id = productoIdPorSlug.get(slug);
    if (!id) throw new Error(`No se encontró el producto "${slug}".`);
    return id;
  };
  await escribirEnLotes(
    "variantes (crear)",
    plan.variantes.crear.map((v) => ({
      codigo_ribi: v.codigo_ribi,
      producto_id: productoId(v.productoSlug),
      nombre_ribi: v.nombre_ribi,
      presentacion: v.presentacion,
      aroma: v.aroma,
      disponible: v.disponible,
      orden: v.orden,
    })),
    (lote) => supabase.from("variantes").insert(lote),
  );
  await escribirEnLotes(
    "variantes (actualizar)",
    plan.variantes.actualizar.map((v) => ({
      codigo_ribi: v.codigo_ribi,
      producto_id: productoId(v.productoSlug),
      nombre_ribi: v.nombre_ribi,
      presentacion: v.presentacion,
      aroma: v.aroma,
      orden: v.orden,
    })),
    (lote) =>
      supabase.from("variantes").upsert(lote, { onConflict: "codigo_ribi" }),
  );
  console.log(
    `variantes: ${plan.variantes.crear.length} creadas, ${plan.variantes.actualizar.length} actualizadas`,
  );
}

export async function main(argumentos: string[]): Promise<number> {
  const desconocidos = argumentos.filter((a) => a !== "--aplicar");
  if (desconocidos.length > 0) {
    console.error(
      `Argumento no reconocido: ${desconocidos.join(" ")}. El único válido es --aplicar.`,
    );
    return 1;
  }
  const aplicarCambios = argumentos.includes("--aplicar");

  // 1. Leer y validar el archivo antes de tocar la red.
  let datos: unknown;
  try {
    datos = JSON.parse(
      readFileSync(new URL("../data/catalogo.json", import.meta.url), "utf-8"),
    );
  } catch (error) {
    console.error(
      `No se pudo leer data/catalogo.json: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  }
  const validacion = validarCatalogo(datos);
  if (!validacion.ok) {
    console.error(`data/catalogo.json tiene ${validacion.errores.length} error(es):`);
    for (const error of validacion.errores) console.error(`- ${error}`);
    return 1;
  }

  // 2. Variables de entorno: se dice cuál falta, nunca su valor.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.SUPABASE_SECRET_KEY;
  const faltantes = [
    ["NEXT_PUBLIC_SUPABASE_URL", url],
    ["SUPABASE_SECRET_KEY", llave],
  ]
    .filter(([, valor]) => !valor)
    .map(([nombre]) => nombre);
  if (!url || !llave) {
    console.error(`Falta la variable de entorno: ${faltantes.join(", ")}.`);
    return 1;
  }

  // 3. Cliente con la llave secreta; sin sesión, es un script de servidor.
  const supabase = createClient(url, llave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // 4 y 5. Leer lo existente y calcular los cambios.
    const plan = calcularPlan(validacion.catalogo, await leerExistente(supabase));
    console.log(
      aplicarCambios
        ? "Modo: APLICAR (se escribe en Supabase)."
        : "Modo: SIMULACIÓN (no se escribe nada). Usa --aplicar para escribir.",
    );
    imprimirResumen(plan);

    // 6 y 7. Solo con --aplicar se escribe, en orden: lineas, productos, variantes.
    if (aplicarCambios) {
      console.log("");
      await aplicar(supabase, plan);
    }
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

// Solo se ejecuta al lanzar el archivo directamente, no al importarlo en pruebas.
if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
