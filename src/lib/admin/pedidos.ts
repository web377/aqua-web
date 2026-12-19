import "server-only";
// Lectura de pedidos para el panel con el cliente de servidor (salta RLS):
// llamar siempre después de requerirAdmin(). Los errores no incluyen el mensaje
// de la base de datos, que podría traer datos del comprador.

import { crearClienteServidor } from "@/lib/supabase/servidor";
import { formatCOP, formatFechaHora } from "@/lib/format";
import type { Regimen } from "@/lib/pedidos/validar-entrada";
import {
  ETIQUETAS_METODO,
  estadoVisibleEnPanel,
  filtroDePestana,
  tiempoRestante,
  tipoDeReembolso,
  type EstadoPedido,
  type TipoReembolso,
  type EstadoVisible,
  type Filtros,
  type MetodoEntrega,
} from "./estado-pedido";

export const POR_PAGINA = 25;

/** Fila de la lista ya formateada: la puede pintar el servidor o el navegador. */
export type FilaPedido = {
  numero: string;
  fecha: string;
  nombre: string;
  documento: string;
  metodo: string;
  total: string;
  estado: EstadoVisible;
  /** Dinero devuelto: etiqueta junto al estado. */
  reembolso: TipoReembolso | null;
};

export type ListaDePedidos = {
  filas: FilaPedido[];
  total: number;
};

function fallo(): never {
  throw new Error("pedidos_consulta_fallida");
}

const COLUMNAS_LISTA =
  "numero, estado, creado_en, vence_en, nombre, tipo_documento, numero_documento, metodo_entrega, total_cop, mp_order_id, mp_estado";

type FilaCruda = {
  numero: string;
  estado: EstadoPedido;
  creado_en: string;
  vence_en: string;
  nombre: string;
  tipo_documento: string;
  numero_documento: string;
  metodo_entrega: MetodoEntrega;
  total_cop: number;
  mp_order_id?: string | null;
  mp_estado?: string | null;
};

function aFila(p: FilaCruda, ahora: Date, reembolsado: Map<string, number>): FilaPedido {
  return {
    numero: p.numero,
    fecha: formatFechaHora(p.creado_en),
    nombre: p.nombre,
    documento: `${p.tipo_documento} ${p.numero_documento}`,
    metodo: ETIQUETAS_METODO[p.metodo_entrega],
    total: formatCOP(p.total_cop),
    estado: estadoVisibleEnPanel(p, ahora),
    reembolso: tipoDeReembolso({
      totalCop: p.total_cop,
      reembolsadoCop: reembolsado.get(p.numero) ?? 0,
      mpEstado: p.mp_estado,
    }),
  };
}

/**
 * Suma de reembolsos registrados por número de pedido. Si la consulta falla (por
 * ejemplo, la migración 0022 aún no se aplicó), no hay etiquetas: nunca rompe la lista.
 */
async function reembolsadoPorNumero(numeros: string[]): Promise<Map<string, number>> {
  const suma = new Map<string, number>();
  if (numeros.length === 0) return suma;
  const { data, error } = await crearClienteServidor()
    .from("pedido_reembolsos")
    .select("monto_cop, pedidos!inner(numero)")
    .in("pedidos.numero", numeros);
  if (error || !data) return suma;
  for (const f of data as unknown as { monto_cop: number; pedidos: { numero: string } }[]) {
    suma.set(f.pedidos.numero, (suma.get(f.pedidos.numero) ?? 0) + f.monto_cop);
  }
  return suma;
}

export async function listarPedidos({
  pestana,
  q,
  pagina,
}: Filtros): Promise<ListaDePedidos> {
  const ahora = new Date();
  let consulta = crearClienteServidor()
    .from("pedidos")
    .select(COLUMNAS_LISTA, { count: "exact" });

  const filtro = filtroDePestana(pestana);
  // La fecha la genera el servidor: no hay texto del usuario en este or().
  const iso = ahora.toISOString();
  if (filtro.tipo === "pendientes_vigentes") {
    // Sin los de Mercado Pago: su pago se confirma solo (siguen en "Todos").
    consulta = consulta
      .eq("estado", "pendiente_pago")
      .gte("vence_en", iso)
      .is("mp_order_id", null);
  } else if (filtro.tipo === "vencidos") {
    consulta = consulta.or(
      `estado.eq.vencido,and(estado.eq.pendiente_pago,vence_en.lt."${iso}",mp_order_id.is.null)`,
    );
  } else if (filtro.tipo === "estados") {
    consulta = consulta.in("estado", filtro.estados);
  } else if (filtro.tipo === "error_ribi") {
    consulta = consulta.eq("ribi_estado", "error");
  }

  // q solo puede ser un número de pedido (leerFiltros). La búsqueda por
  // documento va aparte, en buscarPorDocumento.
  if (q) consulta = consulta.eq("numero", q);

  const desde = (pagina - 1) * POR_PAGINA;
  const { data, error, count } = await consulta
    .order("creado_en", { ascending: false })
    .range(desde, desde + POR_PAGINA - 1);

  // PGRST103: la página pedida está más allá del último pedido.
  if (error?.code === "PGRST103") return { filas: [], total: 0 };
  if (error || !data) fallo();

  const crudas = data as unknown as FilaCruda[];
  const reembolsado = await reembolsadoPorNumero(crudas.map((p) => p.numero));
  const filas = crudas.map((p) => aFila(p, ahora, reembolsado));
  return { filas, total: count ?? filas.length };
}

/**
 * Pedidos de un documento, de todas las pestañas (máximo 25, lo fija la función
 * SQL). rpc envía el documento en el cuerpo: no queda en la URL de la petición.
 */
export async function buscarPorDocumento(
  documento: string,
): Promise<ListaDePedidos> {
  const { data, error } = await crearClienteServidor().rpc(
    "buscar_pedidos_por_documento",
    { p_documento: documento },
  );
  if (error || !data) fallo();

  const ahora = new Date();
  const crudas = data as FilaCruda[];
  // La función SQL no devuelve los datos de Mercado Pago: se leen aparte, solo
  // por número de pedido (nunca por documento).
  const mp = new Map<string, { mp_order_id: string | null; mp_estado: string | null }>();
  if (crudas.length > 0) {
    const { data: extra } = await crearClienteServidor()
      .from("pedidos")
      .select("numero, mp_order_id, mp_estado")
      .in(
        "numero",
        crudas.map((p) => p.numero),
      );
    for (const e of (extra ?? []) as { numero: string; mp_order_id: string | null; mp_estado: string | null }[]) {
      mp.set(e.numero, e);
    }
  }
  const reembolsado = await reembolsadoPorNumero(crudas.map((p) => p.numero));
  const filas = crudas.map((p) => aFila({ ...p, ...mp.get(p.numero) }, ahora, reembolsado));
  return { filas, total: filas.length };
}

export type NumeroReciente = { numero: string; fecha: string; total: string };

/** Para las sugerencias por número: los 1000 más recientes, sin datos personales. */
export async function listarNumerosRecientes(): Promise<NumeroReciente[]> {
  const { data, error } = await crearClienteServidor()
    .from("pedidos")
    .select("numero, creado_en, total_cop")
    .order("creado_en", { ascending: false })
    .limit(1000);
  if (error || !data) fallo();
  return (data as { numero: string; creado_en: string; total_cop: number }[]).map((p) => ({
    numero: p.numero,
    fecha: formatFechaHora(p.creado_en),
    total: formatCOP(p.total_cop),
  }));
}

export type PedidoPorConfirmar = {
  numero: string;
  total: string;
  restante: string;
};

/** Pendientes con plazo vigente y sin Mercado Pago (esos se confirman solos). */
export async function listarPorConfirmar(): Promise<PedidoPorConfirmar[]> {
  const ahora = new Date();
  const { data, error } = await crearClienteServidor()
    .from("pedidos")
    .select("numero, total_cop, vence_en")
    .eq("estado", "pendiente_pago")
    .gte("vence_en", ahora.toISOString())
    .is("mp_order_id", null)
    .order("creado_en", { ascending: true });
  if (error || !data) fallo();

  return data.map((p) => ({
    numero: p.numero as string,
    total: formatCOP(p.total_cop as number),
    restante: tiempoRestante(p.vence_en as string, ahora) ?? "Vence ahora",
  }));
}

/**
 * Llama a la función SQL que valida y registra el cambio. Devuelve solo el
 * error (o null); quien llama lo traduce sin registrarlo.
 */
export async function cambiarEstadoPedido(cambio: {
  numero: string;
  nuevo: EstadoPedido;
  adminId: string;
  actor: string;
  nota: string | null;
}): Promise<{ message: string } | null> {
  const { error } = await crearClienteServidor().rpc("cambiar_estado_pedido", {
    p_numero: cambio.numero,
    p_nuevo: cambio.nuevo,
    p_admin: cambio.adminId,
    p_actor: cambio.actor,
    p_nota: cambio.nota,
  });
  return error;
}

export type ReembolsoRegistrado = {
  id: string;
  monto_cop: number;
  tipo: "parcial" | "total";
  medio: string;
  nota: string | null;
  creado_en: string;
};

/** Reembolsos de un pedido, del más reciente al más antiguo. Vacío si no se pueden leer. */
export async function leerReembolsos(numero: string): Promise<ReembolsoRegistrado[]> {
  const { data, error } = await crearClienteServidor()
    .from("pedido_reembolsos")
    .select("id, monto_cop, tipo, medio, nota, creado_en, pedidos!inner(numero)")
    .eq("pedidos.numero", numero)
    .order("creado_en", { ascending: false });
  if (error || !data) return [];
  return (data as unknown as (ReembolsoRegistrado & { pedidos: unknown })[]).map(
    (r) => ({ id: r.id, monto_cop: r.monto_cop, tipo: r.tipo, medio: r.medio, nota: r.nota, creado_en: r.creado_en }),
  );
}

/** Lo que la acción necesita para validar: estado, total y lo ya devuelto. Null si no existe. */
export async function leerSaldoReembolso(
  numero: string,
): Promise<{ estado: string; totalCop: number; reembolsadoCop: number } | null> {
  const { data, error } = await crearClienteServidor()
    .from("pedidos")
    .select("estado, total_cop")
    .eq("numero", numero)
    .maybeSingle();
  if (error || !data) return null;
  const previos = await leerReembolsos(numero);
  return {
    estado: data.estado as string,
    totalCop: data.total_cop as number,
    reembolsadoCop: previos.reduce((suma, r) => suma + r.monto_cop, 0),
  };
}

/** Llama a registrar_reembolso; devuelve el error (o null) sin registrarlo. */
export async function registrarReembolsoPedido(r: {
  numero: string;
  tipo: "parcial" | "total";
  montoCop: number | null;
  medio: string;
  nota: string | null;
  adminId: string;
  actor: string;
}): Promise<{ message: string } | null> {
  const { error } = await crearClienteServidor().rpc("registrar_reembolso", {
    p_numero: r.numero,
    p_tipo: r.tipo,
    p_monto_cop: r.montoCop,
    p_medio: r.medio,
    p_nota: r.nota,
    p_admin: r.adminId,
    p_actor: r.actor,
  });
  return error;
}

export async function contarPorConfirmar(): Promise<number> {
  const { count, error } = await crearClienteServidor()
    .from("pedidos")
    .select("id", { count: "exact", head: true })
    .eq("estado", "pendiente_pago")
    .gte("vence_en", new Date().toISOString())
    .is("mp_order_id", null);
  if (error) fallo();
  return count ?? 0;
}

/** Pagados que faltan por enviar o entregar (la pestaña "Por despachar"). */
export async function contarPorDespachar(): Promise<number> {
  const { count, error } = await crearClienteServidor()
    .from("pedidos")
    .select("id", { count: "exact", head: true })
    .eq("estado", "pagado");
  if (error) fallo();
  return count ?? 0;
}

/** La pestaña "Con error": no se envió bien a Ribi. */
export async function contarConErrorRibi(): Promise<number> {
  const { count, error } = await crearClienteServidor()
    .from("pedidos")
    .select("id", { count: "exact", head: true })
    .eq("ribi_estado", "error");
  if (error) fallo();
  return count ?? 0;
}

export type DetallePedido = {
  numero: string;
  estado: EstadoPedido;
  creado_en: string;
  vence_en: string;
  mp_order_id: string | null;
  mp_estado: string | null;
  cancelado_motivo: string | null;
  tipo_documento: string;
  numero_documento: string;
  regimen: Regimen | null;
  nombre: string;
  email: string;
  telefono: string;
  metodo_entrega: MetodoEntrega;
  departamento: string | null;
  ciudad: string | null;
  direccion: string | null;
  indicaciones: string | null;
  zona: string | null;
  latitud: number | null;
  longitud: number | null;
  subtotal_cop: number;
  domicilio_cop: number;
  total_cop: number;
  pedido_items: {
    id: string;
    codigo_ribi: string;
    nombre_producto: string;
    presentacion: string;
    aroma: string | null;
    cantidad: number;
    precio_unitario_cop: number;
    subtotal_cop: number;
  }[];
  pedido_eventos: {
    id: string;
    estado_anterior: EstadoPedido | null;
    estado_nuevo: EstadoPedido;
    actor: string;
    nota: string | null;
    creado_en: string;
  }[];
};

export async function obtenerPedido(
  numero: string,
): Promise<DetallePedido | null> {
  // Un número con otra forma no existe: ni siquiera se consulta.
  if (!/^AQ-\d{4}-\d{6,}$/.test(numero)) return null;

  const { data, error } = await crearClienteServidor()
    .from("pedidos")
    .select(
      `numero, estado, creado_en, vence_en, mp_order_id, mp_estado, cancelado_motivo,
       tipo_documento, numero_documento, regimen,
       nombre, email, telefono, metodo_entrega, departamento, ciudad, direccion,
       indicaciones, zona, latitud, longitud, subtotal_cop, domicilio_cop, total_cop,
       pedido_items (id, codigo_ribi, nombre_producto, presentacion, aroma,
         cantidad, precio_unitario_cop, subtotal_cop),
       pedido_eventos (id, estado_anterior, estado_nuevo, actor, nota, creado_en)`,
    )
    .eq("numero", numero)
    .order("codigo_ribi", { referencedTable: "pedido_items" })
    .order("creado_en", { referencedTable: "pedido_eventos", ascending: false })
    .maybeSingle();

  if (error) fallo();
  return data as unknown as DetallePedido | null;
}
