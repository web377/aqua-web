import "server-only";
// Lectura de pedidos para el panel con el cliente de servidor (salta RLS):
// llamar siempre después de requerirAdmin(). Los errores no incluyen el mensaje
// de la base de datos, que podría traer datos del comprador.

import { crearClienteServidor } from "@/lib/supabase/servidor";
import { formatCOP, formatFechaHora } from "@/lib/format";
import {
  ETIQUETAS_METODO,
  estadoVisible,
  filtroDePestana,
  interpretarBusqueda,
  type EstadoPedido,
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
  estado: EstadoPedido;
};

export type ListaDePedidos = {
  filas: FilaPedido[];
  total: number;
};

function fallo(): never {
  throw new Error("pedidos_consulta_fallida");
}

export async function listarPedidos({
  pestana,
  q,
  pagina,
}: Filtros): Promise<ListaDePedidos> {
  const ahora = new Date();
  let consulta = crearClienteServidor()
    .from("pedidos")
    .select(
      "numero, estado, creado_en, vence_en, nombre, tipo_documento, numero_documento, metodo_entrega, total_cop",
      { count: "exact" },
    );

  const filtro = filtroDePestana(pestana);
  // La fecha la genera el servidor: no hay texto del usuario en este or().
  const iso = ahora.toISOString();
  if (filtro.tipo === "pendientes_vigentes") {
    consulta = consulta.eq("estado", "pendiente_pago").gte("vence_en", iso);
  } else if (filtro.tipo === "vencidos") {
    consulta = consulta.or(
      `estado.eq.vencido,and(estado.eq.pendiente_pago,vence_en.lt."${iso}")`,
    );
  } else if (filtro.tipo === "estados") {
    consulta = consulta.in("estado", filtro.estados);
  }

  const busqueda = interpretarBusqueda(q);
  if (busqueda?.tipo === "numero") {
    consulta = consulta.eq("numero", busqueda.valor);
  } else if (busqueda?.tipo === "digitos") {
    // interpretarBusqueda garantiza que valor son solo dígitos, por eso puede
    // ir dentro de or().
    consulta = consulta.or(
      `numero_documento.eq.${busqueda.valor},numero.like.*${busqueda.valor}`,
    );
  }

  const desde = (pagina - 1) * POR_PAGINA;
  const { data, error, count } = await consulta
    .order("creado_en", { ascending: false })
    .range(desde, desde + POR_PAGINA - 1);

  // PGRST103: la página pedida está más allá del último pedido.
  if (error?.code === "PGRST103") return { filas: [], total: 0 };
  if (error || !data) fallo();

  const filas = data.map((p) => ({
    numero: p.numero as string,
    fecha: formatFechaHora(p.creado_en as string),
    nombre: p.nombre as string,
    documento: `${p.tipo_documento} ${p.numero_documento}`,
    metodo: ETIQUETAS_METODO[p.metodo_entrega as MetodoEntrega],
    total: formatCOP(p.total_cop as number),
    estado: estadoVisible(
      { estado: p.estado as EstadoPedido, vence_en: p.vence_en as string },
      ahora,
    ),
  }));
  return { filas, total: count ?? filas.length };
}

export async function contarPorConfirmar(): Promise<number> {
  const { count, error } = await crearClienteServidor()
    .from("pedidos")
    .select("id", { count: "exact", head: true })
    .eq("estado", "pendiente_pago")
    .gte("vence_en", new Date().toISOString());
  if (error) fallo();
  return count ?? 0;
}

export type DetallePedido = {
  numero: string;
  estado: EstadoPedido;
  creado_en: string;
  vence_en: string;
  tipo_documento: string;
  numero_documento: string;
  nombre: string;
  email: string;
  telefono: string;
  metodo_entrega: MetodoEntrega;
  departamento: string | null;
  ciudad: string | null;
  direccion: string | null;
  indicaciones: string | null;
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
      `numero, estado, creado_en, vence_en, tipo_documento, numero_documento,
       nombre, email, telefono, metodo_entrega, departamento, ciudad, direccion,
       indicaciones, subtotal_cop, domicilio_cop, total_cop,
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
