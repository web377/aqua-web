import "server-only";
// Lectura y cambio de PQR para el panel con el cliente de servidor (salta RLS):
// llamar siempre después de requerirAdmin(). Los errores no incluyen el mensaje
// de la base de datos, que podría traer datos personales.

import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { TipoDocumento } from "@/lib/pedidos/validar-entrada";
import type { TipoPqr } from "@/lib/pqr/validar-entrada";
import { ESTADOS_ABIERTOS, PESTANAS_PQR, esRadicado, type EstadoPqr, type PestanaPqr } from "./estado-pqr";

export const PQR_POR_PAGINA = 25;

function fallo(): never {
  throw new Error("pqr_consulta_fallida");
}

export type FilaPqr = {
  radicado: string;
  tipo: TipoPqr;
  nombre: string;
  estado: EstadoPqr;
  creado_en: string;
};

export async function listarPqr({
  pestana,
  q,
  pagina,
}: {
  pestana: PestanaPqr;
  q: string;
  pagina: number;
}): Promise<{ filas: FilaPqr[]; total: number }> {
  let consulta = crearClienteServidor()
    .from("pqr")
    .select("radicado, tipo, nombre, estado, creado_en", { count: "exact" });

  // Un radicado se busca en todos los estados, no solo en la pestaña abierta.
  const estado = PESTANAS_PQR.find((p) => p.id === pestana)?.estado;
  if (q) consulta = consulta.eq("radicado", q);
  else if (pestana === "abiertas") consulta = consulta.in("estado", ESTADOS_ABIERTOS);
  else if (estado) consulta = consulta.eq("estado", estado);

  const desde = (pagina - 1) * PQR_POR_PAGINA;
  const { data, error, count } = await consulta
    .order("creado_en", { ascending: false })
    .range(desde, desde + PQR_POR_PAGINA - 1);

  // PGRST103: la página pedida está más allá del último registro.
  if (error?.code === "PGRST103") return { filas: [], total: 0 };
  if (error || !data) fallo();
  return { filas: data as FilaPqr[], total: count ?? data.length };
}

/** Cuándo llegó cada PQR sin responder, para contarlas y avisar del plazo. */
export async function listarFechasPqrAbiertas(): Promise<string[]> {
  const { data, error } = await crearClienteServidor()
    .from("pqr")
    .select("creado_en")
    .in("estado", ESTADOS_ABIERTOS);
  if (error || !data) fallo();
  return data.map((p) => p.creado_en as string);
}

/** Las que nadie ha tomado, de la más antigua a la más reciente. */
export async function listarPqrRecibidas(): Promise<
  Pick<FilaPqr, "radicado" | "tipo" | "creado_en">[]
> {
  const { data, error } = await crearClienteServidor()
    .from("pqr")
    .select("radicado, tipo, creado_en")
    .eq("estado", "recibida")
    .order("creado_en", { ascending: true });
  if (error || !data) fallo();
  return data as Pick<FilaPqr, "radicado" | "tipo" | "creado_en">[];
}

export type DetallePqr = FilaPqr & {
  tipo_documento: TipoDocumento;
  numero_documento: string;
  email: string;
  telefono: string;
  numero_pedido: string | null;
  mensaje: string;
  autorizacion_datos_en: string;
  respuesta: string | null;
  respondida_en: string | null;
  respondida_por: string | null;
};

export async function obtenerPqr(radicado: string): Promise<DetallePqr | null> {
  // Un radicado con otra forma no existe: ni siquiera se consulta.
  if (!esRadicado(radicado)) return null;
  const { data, error } = await crearClienteServidor()
    .from("pqr")
    .select(
      `radicado, tipo, nombre, estado, creado_en, tipo_documento, numero_documento,
       email, telefono, numero_pedido, mensaje, autorizacion_datos_en,
       respuesta, respondida_en, respondida_por`,
    )
    .eq("radicado", radicado)
    .maybeSingle();
  if (error) fallo();
  return data as DetallePqr | null;
}

/** Devuelve solo el error (o null); quien llama lo traduce sin registrarlo. */
export async function cambiarEstadoPqr(cambio: {
  radicado: string;
  nuevo: EstadoPqr;
  actor: string;
  respuesta: string | null;
}): Promise<{ message: string } | null> {
  const { error } = await crearClienteServidor().rpc("cambiar_estado_pqr", {
    p_radicado: cambio.radicado,
    p_nuevo: cambio.nuevo,
    p_actor: cambio.actor,
    p_respuesta: cambio.respuesta,
  });
  return error;
}
