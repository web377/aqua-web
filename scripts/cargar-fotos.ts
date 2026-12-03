// Carga fotos de productos desde una carpeta a Supabase Storage. Cada archivo se
// llama como un código de variante (el primero del producto) más la extensión,
// por ejemplo PSC001.jpg.
// Por defecto solo simula y muestra un resumen; con --aplicar sube. Los
// productos que ya tienen foto se saltan, salvo con --reemplazar.
//
// Uso:  npm run fotos:cargar -- <carpeta>                          (simulación)
//       npm run fotos:cargar -- <carpeta> --aplicar [--reemplazar]

import { readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { guardarFoto } from "../src/lib/imagenes/guardar.ts";
import { procesarImagen } from "../src/lib/imagenes/procesar.ts";

const TAMANO_PAGINA = 1000;
const EXTENSIONES = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export type VarianteFoto = {
  codigo: string;
  /** Posición dentro del producto; la menor es el "primer código". */
  orden: number;
  productoId: string;
  producto: string;
  /** Ruta de la foto que ya tiene el producto. */
  imagenPath: string | null;
};

export type Pareja = {
  archivo: string;
  codigo: string;
  productoId: string;
  producto: string;
  anterior: string | null;
};

export type Emparejamiento = {
  subir: Pareja[];
  /** El producto ya tiene foto y no se pidió reemplazar. */
  conFoto: Pareja[];
  /** Otro archivo del mismo producto tiene prioridad. */
  sobrantes: Pareja[];
  sinPareja: string[];
};

// Igual que el carrito: sin espacios y en mayúsculas.
function normalizarCodigo(codigo: string): string {
  return codigo.replace(/\s+/g, "").toUpperCase();
}

/**
 * Empareja nombres de archivo con productos. Si varios archivos son del mismo
 * producto, gana el de la variante con menor orden.
 */
export function emparejar(
  archivos: string[],
  variantes: VarianteFoto[],
  reemplazar: boolean,
): Emparejamiento {
  const porCodigo = new Map(
    variantes.map((v) => [normalizarCodigo(v.codigo), v]),
  );
  const resultado: Emparejamiento = {
    subir: [],
    conFoto: [],
    sobrantes: [],
    sinPareja: [],
  };

  const encontrados: { archivo: string; variante: VarianteFoto }[] = [];
  for (const archivo of [...archivos].sort()) {
    const extension = extname(archivo);
    const variante = EXTENSIONES.has(extension.toLowerCase())
      ? porCodigo.get(normalizarCodigo(archivo.slice(0, -extension.length)))
      : undefined;
    if (variante) encontrados.push({ archivo, variante });
    else resultado.sinPareja.push(archivo);
  }
  encontrados.sort((a, b) => a.variante.orden - b.variante.orden);

  const productos = new Set<string>();
  for (const { archivo, variante } of encontrados) {
    const pareja: Pareja = {
      archivo,
      codigo: variante.codigo,
      productoId: variante.productoId,
      producto: variante.producto,
      anterior: variante.imagenPath,
    };
    if (productos.has(variante.productoId)) {
      resultado.sobrantes.push(pareja);
      continue;
    }
    productos.add(variante.productoId);
    if (variante.imagenPath && !reemplazar) resultado.conFoto.push(pareja);
    else resultado.subir.push(pareja);
  }
  return resultado;
}

async function leerVariantes(supabase: SupabaseClient): Promise<VarianteFoto[]> {
  type Fila = {
    codigo_ribi: string;
    orden: number;
    productos: { id: string; nombre: string; imagen_path: string | null };
  };
  const filas: Fila[] = [];
  // PostgREST devuelve como máximo 1000 filas por consulta: se lee por páginas.
  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await supabase
      .from("variantes")
      .select("codigo_ribi, orden, productos(id, nombre, imagen_path)")
      .order("id")
      .range(desde, desde + TAMANO_PAGINA - 1);
    if (error) throw new Error(`No se pudo leer "variantes": ${error.message}`);
    filas.push(...(data as unknown as Fila[]));
    if (data.length < TAMANO_PAGINA) break;
  }
  return filas.map((f) => ({
    codigo: f.codigo_ribi,
    orden: f.orden,
    productoId: f.productos.id,
    producto: f.productos.nombre,
    imagenPath: f.productos.imagen_path,
  }));
}

function listar(titulo: string, elementos: string[]): void {
  console.log(`${titulo}: ${elementos.length}`);
  for (const elemento of elementos) console.log(`  ${elemento}`);
}

const describir = (p: Pareja) => `${p.archivo} → ${p.producto}`;

export async function main(argumentos: string[]): Promise<number> {
  const opciones = argumentos.filter((a) => a.startsWith("--"));
  const carpetas = argumentos.filter((a) => !a.startsWith("--"));
  const desconocidos = opciones.filter(
    (a) => a !== "--aplicar" && a !== "--reemplazar",
  );
  if (desconocidos.length > 0 || carpetas.length !== 1) {
    console.error(
      "Uso: npm run fotos:cargar -- <carpeta> [--aplicar] [--reemplazar]",
    );
    return 1;
  }
  const [carpeta] = carpetas;
  const aplicar = opciones.includes("--aplicar");
  const reemplazar = opciones.includes("--reemplazar");

  let archivos: string[];
  try {
    archivos = readdirSync(carpeta, { withFileTypes: true })
      .filter((entrada) => entrada.isFile())
      .map((entrada) => entrada.name);
  } catch {
    console.error(`No se pudo leer la carpeta "${carpeta}".`);
    return 1;
  }

  // Variables de entorno: se dice cuál falta, nunca su valor.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !llave) {
    const faltante = url ? "SUPABASE_SECRET_KEY" : "NEXT_PUBLIC_SUPABASE_URL";
    console.error(`Falta la variable de entorno: ${faltante}.`);
    return 1;
  }
  const supabase = createClient(url, llave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const plan = emparejar(archivos, await leerVariantes(supabase), reemplazar);
    console.log(
      aplicar
        ? "Modo: APLICAR (se sube a Supabase)."
        : "Modo: SIMULACIÓN (no se sube nada). Usa --aplicar para subir.",
    );

    const hechas: string[] = [];
    const fallidas: string[] = [];
    // De a una: así no se cargan todas las fotos en memoria.
    for (const pareja of plan.subir) {
      try {
        // También en simulación: así se ven antes los archivos que no sirven.
        const webp = await procesarImagen(
          readFileSync(join(carpeta, pareja.archivo)),
        );
        if (aplicar) {
          await guardarFoto(supabase, pareja.productoId, pareja.anterior, webp);
        }
        hechas.push(`${describir(pareja)}${pareja.anterior ? " (reemplaza)" : ""}`);
      } catch (error) {
        fallidas.push(
          `${describir(pareja)}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    listar(aplicar ? "Subidas" : "Se subirían", hechas);
    listar("Saltadas porque el producto ya tiene foto", plan.conFoto.map(describir));
    listar("Ignoradas por haber otra del mismo producto", plan.sobrantes.map(describir));
    listar("Archivos sin pareja", plan.sinPareja);
    listar("Con error", fallidas);
    if (aplicar && hechas.length > 0) {
      console.log("La tienda muestra las fotos nuevas en máximo una hora.");
    }
    return fallidas.length > 0 ? 1 : 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

// Solo se ejecuta al lanzar el archivo directamente, no al importarlo en pruebas.
if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
