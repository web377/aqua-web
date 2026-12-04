import "server-only";
// Llamar siempre después de requerirAdmin(). El error no incluye el mensaje de la
// base de datos.

import { crearClienteServidor } from "@/lib/supabase/servidor";
import { calcularEstadisticas, type Estadisticas } from "./estadisticas";

export async function leerEstadisticas(): Promise<Estadisticas> {
  const { data, error } = await crearClienteServidor().rpc("estadisticas_panel");
  if (error) throw new Error("estadisticas_consulta_fallida");
  return calcularEstadisticas(data);
}
