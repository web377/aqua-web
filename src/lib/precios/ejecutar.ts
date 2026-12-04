import "server-only";
// La sincronización desde la aplicación (panel y cron). Quien la llama autoriza
// e invalida la etiqueta "catalogo".

import {
  alertarDesactivacionesRetenidas,
  alertarSincronizacionFallida,
} from "@/lib/correo/alertas";
import { leerParametros } from "@/lib/ribi/config";
import { clienteRibi } from "@/lib/ribi/servidor";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { sincronizarConRegistro, type Resultado } from "./registro";
import type { Modo } from "./sincronizacion";

export async function sincronizarPrecios(
  modo: Modo,
  origen: "cron" | "panel",
): Promise<Resultado> {
  const resultado = await sincronizarConRegistro({
    supabase: crearClienteServidor(),
    ribi: clienteRibi,
    lista: () => leerParametros(process.env).listaPrecio,
    modo,
    origen,
  });
  // Una simulación no actualiza nada: su fallo solo se ve en pantalla.
  if (modo === "aplicacion") {
    if (!resultado.ok) {
      await alertarSincronizacionFallida(resultado.codigo);
    } else if (resultado.calculo.desactivacionesRetenidas.length > 0) {
      await alertarDesactivacionesRetenidas(resultado.calculo.desactivacionesRetenidas.length);
    }
  }
  return resultado;
}
