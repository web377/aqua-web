import "server-only";
// Lectura de la cuenta con el cliente de servidor (salta RLS): el id y el correo
// salen siempre de la sesión comprobada, nunca del navegador. Los errores no
// incluyen el mensaje de la base de datos, que podría traer datos personales.

import { armarResumen, type PedidoConsultado, type ResumenPedido } from "@/lib/pedidos/consulta";
import type { TipoDocumento } from "@/lib/pedidos/validar-entrada";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esPedidoDelCliente, type Cliente } from "./pedidos";
import type { DatosCliente } from "./validar";

const MAXIMO_PEDIDOS = 100;

function fallo(): never {
  throw new Error("cuenta_consulta_fallida");
}

type FilaPedido = PedidoConsultado & { numero: string; user_id: string | null };

/** Pedidos del cliente, del más reciente al más antiguo; con número, solo ese. */
export async function pedidosDeCliente(
  cliente: Cliente,
  numero: string | null = null,
): Promise<ResumenPedido[]> {
  const { data, error } = await crearClienteServidor()
    // rpc: el correo viaja en el cuerpo y no queda en la URL de la petición.
    .rpc("pedidos_de_cliente", {
      p_user_id: cliente.id,
      p_email: cliente.correoVerificado,
      p_numero: numero,
    })
    .select(
      `numero, user_id, email, estado, creado_en, vence_en, metodo_entrega, total_cop,
       mp_order_id, mp_estado, cancelado_motivo,
       pedido_items (nombre_producto, presentacion, aroma, cantidad),
       pedido_eventos (estado_nuevo, nota)`,
    )
    .order("creado_en", { ascending: false })
    .limit(MAXIMO_PEDIDOS);
  if (error || !data) fallo();

  const ahora = new Date();
  return (data as unknown as FilaPedido[])
    // La base ya filtra; se vuelve a comprobar antes de mostrar nada.
    .filter((p) => esPedidoDelCliente(p, cliente))
    .map((p) => armarResumen(p.numero, p, ahora));
}

export async function leerDatosCliente(userId: string): Promise<DatosCliente | null> {
  const { data, error } = await crearClienteServidor()
    .from("clientes")
    .select("nombre, tipo_documento, numero_documento, telefono")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) fallo();
  // Una cuenta nueva tiene fila (con la autorización) pero todavía sin datos.
  if (!data?.nombre) return null;
  return {
    nombre: data.nombre as string,
    tipoDocumento: data.tipo_documento as TipoDocumento,
    numeroDocumento: data.numero_documento as string,
    telefono: data.telefono as string,
  };
}

export type DireccionGuardada = {
  id: string;
  departamentoId: string;
  departamento: string;
  ciudadId: string;
  ciudad: string;
  direccion: string;
  indicaciones: string | null;
  /** Punto del mapa; solo en Villavicencio, y no en las guardadas antes. */
  punto: { lat: number; lng: number } | null;
};

export async function leerDirecciones(userId: string): Promise<DireccionGuardada[]> {
  const { data, error } = await crearClienteServidor()
    .from("clientes_direcciones")
    .select(
      `id, departamento, ciudad, id_departamento_ribi, id_ciudad_ribi, direccion, indicaciones,
       latitud, longitud`,
    )
    .eq("user_id", userId)
    .order("creado_en", { ascending: true });
  if (error || !data) fallo();
  return data.map((d) => ({
    id: d.id as string,
    departamentoId: d.id_departamento_ribi as string,
    departamento: d.departamento as string,
    ciudadId: d.id_ciudad_ribi as string,
    ciudad: d.ciudad as string,
    direccion: d.direccion as string,
    indicaciones: d.indicaciones as string | null,
    punto:
      d.latitud === null || d.longitud === null
        ? null
        : { lat: Number(d.latitud), lng: Number(d.longitud) },
  }));
}
