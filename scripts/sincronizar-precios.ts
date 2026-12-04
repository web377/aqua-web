// Sincroniza precios e IVA con Ribi usando la misma lógica del panel y del cron:
// todo o nada, retiene los cambios de más del 50 % y deja el registro en
// ribi_sincronizaciones. Por defecto solo simula; con --aplicar escribe.
//
// Uso:  npm run precios:sincronizar            (simulación)
//       npm run precios:sincronizar -- --aplicar

import { createClient } from "@supabase/supabase-js";
import { filasDeVariantes } from "../src/lib/precios/detalle.ts";
import { sincronizarConRegistro, type Ficha } from "../src/lib/precios/registro.ts";
import type { Calculo } from "../src/lib/precios/sincronizacion.ts";
import { crearClienteRibi } from "../src/lib/ribi/cliente.ts";
import { leerConexion, leerParametros } from "../src/lib/ribi/config.ts";

const precio = (valor: number | null) => (valor === null ? "sin precio" : String(valor));

function lista(titulo: string, elementos: string[]): void {
  console.log(
    `${titulo} (${elementos.length})${elementos.length ? `: ${elementos.join(", ")}` : ""}`,
  );
}

export function resumen(calculo: Calculo, fichas: Map<string, Ficha>): void {
  const variantes = (titulo: string, codigos: string[]) => {
    console.log(`${titulo} (${codigos.length})`);
    for (const f of filasDeVariantes(codigos, fichas)) {
      console.log(`  - ${[f.producto, f.detalle, `código ${f.codigo}`].filter(Boolean).join(" · ")}`);
    }
  };
  const cambian = (activa: boolean) =>
    calculo.activas.filter((a) => a.activa === activa).map((a) => a.codigo_ribi);
  const cambio = (c: { codigo_ribi: string; anterior: number | null; nuevo: number | null }) =>
    `${c.codigo_ribi} ${precio(c.anterior)} → ${precio(c.nuevo)}`;
  lista("Precios que cambian", calculo.cambios.map(cambio));
  lista("Retenidos (más del 50 %), esperan aprobación en el panel", calculo.retenidos.map(cambio));
  console.log(`Sin cambio (${calculo.sinCambio.length})`);
  lista("Sin precio en Ribi", calculo.sinPrecio);
  lista("Códigos de la web que no vinieron de Ribi", calculo.faltantes);
  lista("Precio no válido en Ribi (con decimales o negativo)", calculo.invalidos);
  lista(
    "IVA que cambia",
    calculo.ivas.map((i) => `${i.codigo_ribi} ${i.anterior ?? "sin IVA"} → ${i.nuevo}`),
  );
  lista("IVA no utilizable en Ribi (se conserva el de la web)", calculo.sinIva);
  variantes("Presentaciones que pasan a inactivas", cambian(false));
  variantes("Presentaciones que vuelven a estar activas", cambian(true));
  variantes(
    "Desactivaciones retenidas (más del 10 %): se deciden en el panel",
    calculo.desactivacionesRetenidas,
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
  const aplicar = argumentos.includes("--aplicar");

  const env = process.env;
  try {
    // Se dice cuál variable falta o es inválida, nunca su valor.
    const faltantes = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"].filter((n) => !env[n]);
    if (faltantes.length > 0) {
      throw new Error(`Falta la variable de entorno: ${faltantes.join(", ")}.`);
    }
    const conexion = leerConexion(env);
    const { listaPrecio } = leerParametros(env);

    console.log(
      aplicar
        ? "Modo: APLICAR (se escribe en Supabase)."
        : "Modo: SIMULACIÓN (no cambia precios). Usa --aplicar para escribir.",
    );
    console.log(`Lista de precios de Ribi: ${listaPrecio}`);

    const cliente = crearClienteRibi(conexion);
    const resultado = await sincronizarConRegistro({
      supabase: createClient(
        env.NEXT_PUBLIC_SUPABASE_URL as string,
        env.SUPABASE_SECRET_KEY as string,
        { auth: { persistSession: false, autoRefreshToken: false } },
      ),
      ribi: () => cliente,
      lista: () => listaPrecio,
      modo: aplicar ? "aplicacion" : "simulacion",
      origen: "script",
    });
    if (!resultado.ok) {
      console.error(`La sincronización falló (${resultado.codigo}). No se cambió ningún precio.`);
      return 1;
    }
    resumen(resultado.calculo, resultado.fichas);
    if (aplicar) {
      console.log("Precios aplicados. La tienda puede tardar cerca de una hora en mostrarlos.");
    }
    return 0;
  } catch (error) {
    // Aquí solo llegan errores de configuración: nombran la variable, no su valor.
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

// Solo se ejecuta al lanzar el archivo directamente, no al importarlo en pruebas.
if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
