// Sincroniza precio_cop e iva_porcentaje de las variantes desde la lista de
// precios de Ribisoft indicada en RIBI_PRICE_LIST.
// Por defecto solo simula y muestra un resumen; con --aplicar escribe.
// Solo actualiza precio_cop, iva_porcentaje y precio_actualizado_en: no crea
// ni borra filas.
//
// Uso:  npm run precios:sincronizar            (simulación)
//       npm run precios:sincronizar -- --aplicar

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calcularCambiosDePrecio } from "../src/lib/precios/calcular-cambios.ts";
import type {
  CambioDePrecio,
  VariantePrecio,
} from "../src/lib/precios/calcular-cambios.ts";
import { crearClienteRibi } from "../src/lib/ribi/cliente.ts";
import { obtenerTodasLasReferencias } from "../src/lib/ribi/referencias.ts";

const TAMANO_PAGINA = 1000;
const PETICIONES_SIMULTANEAS = 10;

function mensaje(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function leerVariantes(supabase: SupabaseClient): Promise<VariantePrecio[]> {
  const filas: VariantePrecio[] = [];
  // PostgREST devuelve como máximo 1000 filas por consulta: se lee por páginas.
  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await supabase
      .from("variantes")
      .select("codigo_ribi, precio_cop, iva_porcentaje")
      .order("id")
      .range(desde, desde + TAMANO_PAGINA - 1);
    if (error) throw new Error(`No se pudo leer "variantes": ${error.message}`);
    filas.push(...(data as unknown as VariantePrecio[]));
    if (data.length < TAMANO_PAGINA) break;
  }
  return filas;
}

async function conConcurrencia<T>(
  elementos: T[],
  limite: number,
  tarea: (elemento: T) => Promise<void>,
): Promise<void> {
  let siguiente = 0;
  const trabajadores = Array.from(
    { length: Math.min(limite, elementos.length) },
    async () => {
      while (siguiente < elementos.length) {
        await tarea(elementos[siguiente++]);
      }
    },
  );
  await Promise.all(trabajadores);
}

function lista(titulo: string, codigos: string[]): void {
  console.log(
    `${titulo} (${codigos.length})${codigos.length ? `: ${codigos.join(", ")}` : ": ninguna"}`,
  );
}

export async function main(argumentos: string[]): Promise<number> {
  // 1. Solo se acepta --aplicar.
  const desconocidos = argumentos.filter((a) => a !== "--aplicar");
  if (desconocidos.length > 0) {
    console.error(
      `Argumento no reconocido: ${desconocidos.join(" ")}. El único válido es --aplicar.`,
    );
    return 1;
  }
  const aplicar = argumentos.includes("--aplicar");

  // 2. Variables de entorno: se dice cuál falta o es inválida, nunca su valor.
  const env = process.env;
  const requeridas = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SECRET_KEY",
    "RIBI_API_URL",
    "RIBI_USER",
    "RIBI_PASSWORD",
    "RIBI_API_KEY",
    "RIBI_PRICE_LIST",
  ];
  const faltantes = requeridas.filter((nombre) => !env[nombre]);
  if (faltantes.length > 0) {
    console.error(`Falta la variable de entorno: ${faltantes.join(", ")}.`);
    return 1;
  }
  if (!/^[1-5]$/.test(env.RIBI_PRICE_LIST as string)) {
    console.error("RIBI_PRICE_LIST debe ser un entero de 1 a 5.");
    return 1;
  }
  const listaDePrecios = Number(env.RIBI_PRICE_LIST);

  try {
    // 3. Referencias de Ribi: si falla, no se toca Supabase.
    const ribi = crearClienteRibi({
      url: env.RIBI_API_URL as string,
      usuario: env.RIBI_USER as string,
      clave: env.RIBI_PASSWORD as string,
      apiKey: env.RIBI_API_KEY as string,
    });
    const { referencias, paginas } = await obtenerTodasLasReferencias(ribi);

    // 4. Variantes de Supabase.
    const supabase = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL as string,
      env.SUPABASE_SECRET_KEY as string,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const variantes = await leerVariantes(supabase);

    // 5 y 6. Cálculo y resumen.
    const cambios = calcularCambiosDePrecio(variantes, referencias, listaDePrecios);
    console.log(
      aplicar
        ? "Modo: APLICAR (se escribe en Supabase)."
        : "Modo: SIMULACIÓN (no se escribe nada). Usa --aplicar para escribir.",
    );
    console.log(`Lista de precios de Ribisoft: ${listaDePrecios}`);
    console.log(
      `Referencias descargadas: ${referencias.length} (${paginas} páginas)`,
    );
    console.log(`Variantes en la base: ${variantes.length}`);
    console.log(`Variantes a actualizar: ${cambios.aplicar.length}`);
    console.log(`Variantes sin cambio: ${cambios.sinCambio}`);
    lista("No encontradas en Ribi", cambios.noEncontradas);
    lista("Precio o IVA inválido en Ribi", cambios.precioInvalido);
    console.log(
      `Cambio de más del 50 %, NO se aplican (${cambios.cambioGrande.length})${
        cambios.cambioGrande.length
          ? `: ${cambios.cambioGrande.map((c) => `${c.codigo_ribi} ${c.anterior} → ${c.nuevo}`).join(", ")}`
          : ": ninguno"
      }`,
    );
    lista("Inactivas en Ribi (igual se actualizan)", cambios.inactivasEnRibi);

    // 7. Sin --aplicar se termina aquí.
    if (!aplicar) return 0;

    // 8. Escritura: solo precio_cop, iva_porcentaje y precio_actualizado_en.
    const ahora = new Date().toISOString();
    const fallidas: string[] = [];
    let actualizadas = 0;
    await conConcurrencia(
      cambios.aplicar,
      PETICIONES_SIMULTANEAS,
      async (cambio: CambioDePrecio) => {
        const { data, error } = await supabase
          .from("variantes")
          .update({
            precio_cop: cambio.precio_cop,
            iva_porcentaje: cambio.iva_porcentaje,
            precio_actualizado_en: ahora,
          })
          .eq("codigo_ribi", cambio.codigo_ribi)
          .select("codigo_ribi");
        if (error) {
          fallidas.push(`${cambio.codigo_ribi} (${error.message})`);
        } else if (data.length !== 1) {
          fallidas.push(`${cambio.codigo_ribi} (no se encontró la fila)`);
        } else {
          actualizadas++;
        }
      },
    );
    console.log("");
    console.log(`Variantes actualizadas: ${actualizadas}`);
    console.log(
      `Variantes que fallaron (${fallidas.length})${fallidas.length ? `: ${fallidas.join(", ")}` : ""}`,
    );
    return fallidas.length > 0 ? 1 : 0;
  } catch (error) {
    // Los errores de Ribi solo traen code y message; nunca token ni credenciales.
    console.error(mensaje(error));
    return 1;
  }
}

// Solo se ejecuta al lanzar el archivo directamente, no al importarlo en pruebas.
if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
