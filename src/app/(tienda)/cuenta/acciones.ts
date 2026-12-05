"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/admin/acceso";
import { esUuid } from "@/lib/admin/validar";
import { requerirCliente } from "@/lib/cuenta/acceso";
import {
  MAXIMO_DIRECCIONES,
  puedeAgregarDireccion,
  validarDatosCliente,
  validarDireccion,
} from "@/lib/cuenta/validar";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { crearClienteSesion } from "@/lib/supabase/sesion";

// Toda acción empieza por requerirCliente() y filtra por ese usuario. Los datos
// llegan en FormData, no se devuelven y no se registran en logs.

export type ResultadoCuenta =
  | { ok: true }
  | { ok: false; error?: string; campos?: string[] };

const ERROR = "No pudimos guardar el cambio. Intenta de nuevo.";

function registrar(accion: string, codigo: string | undefined) {
  console.error(`cuenta: ${accion}`, codigo ?? "sin_codigo");
}

export async function guardarDatos(datos: FormData): Promise<ResultadoCuenta> {
  const usuario = await requerirCliente();
  const r = validarDatosCliente(Object.fromEntries(datos));
  if ("errores" in r) return { ok: false, campos: Object.keys(r.errores) };

  const { error } = await crearClienteServidor().from("clientes").upsert({
    user_id: usuario.id,
    nombre: r.datos.nombre,
    tipo_documento: r.datos.tipoDocumento,
    numero_documento: r.datos.numeroDocumento,
    telefono: r.datos.telefono,
  });
  if (error) {
    registrar("guardar datos", error.code);
    return { ok: false, error: ERROR };
  }
  refresh();
  return { ok: true };
}

/** Sin id crea una dirección; con id edita una del usuario de la sesión. */
export async function guardarDireccion(datos: FormData): Promise<ResultadoCuenta> {
  const usuario = await requerirCliente();
  const id = String(datos.get("id") ?? "");
  if (id && !esUuid(id)) return { ok: false, error: ERROR };

  const r = validarDireccion(Object.fromEntries(datos));
  if ("errores" in r) return { ok: false, campos: Object.keys(r.errores) };
  const fila = {
    departamento: r.datos.departamento,
    ciudad: r.datos.ciudad,
    id_departamento_ribi: r.datos.departamentoId,
    id_ciudad_ribi: r.datos.ciudadId,
    direccion: r.datos.direccion,
    indicaciones: r.datos.indicaciones,
    latitud: r.datos.punto?.lat ?? null,
    longitud: r.datos.punto?.lng ?? null,
  };
  const supabase = crearClienteServidor();

  if (id) {
    const { data, error } = await supabase
      .from("clientes_direcciones")
      .update(fila)
      .eq("id", id)
      .eq("user_id", usuario.id)
      .select("id");
    if (error || !data?.length) {
      registrar("editar dirección", error?.code);
      return { ok: false, error: ERROR };
    }
  } else {
    const previas = await supabase
      .from("clientes_direcciones")
      .select("id", { count: "exact", head: true })
      .eq("user_id", usuario.id);
    if (previas.error || previas.count === null) {
      registrar("contar direcciones", previas.error?.code);
      return { ok: false, error: ERROR };
    }
    if (!puedeAgregarDireccion(previas.count)) {
      return {
        ok: false,
        error: `Puedes guardar hasta ${MAXIMO_DIRECCIONES} direcciones. Borra una para agregar otra.`,
      };
    }
    const { error } = await supabase
      .from("clientes_direcciones")
      .insert({ ...fila, user_id: usuario.id });
    if (error) {
      registrar("crear dirección", error.code);
      return { ok: false, error: ERROR };
    }
  }
  refresh();
  return { ok: true };
}

export async function borrarDireccion(datos: FormData): Promise<ResultadoCuenta> {
  const usuario = await requerirCliente();
  const id = String(datos.get("id") ?? "");
  if (!esUuid(id)) return { ok: false, error: ERROR };

  const { error } = await crearClienteServidor()
    .from("clientes_direcciones")
    .delete()
    .eq("id", id)
    .eq("user_id", usuario.id);
  if (error) {
    registrar("borrar dirección", error.code);
    return { ok: false, error: ERROR };
  }
  refresh();
  return { ok: true };
}

export async function cerrarSesionCliente() {
  const supabase = await crearClienteSesion();
  await supabase.auth.signOut();
  redirect("/ingresar");
}

/**
 * Borra el usuario de Auth. La base borra en la misma operación sus datos y
 * direcciones (on delete cascade) y deja sus pedidos con user_id null: así no
 * puede quedar a medias.
 */
export async function eliminarCuenta(): Promise<ResultadoCuenta> {
  const usuario = await requerirCliente();
  // Una cuenta del panel no se borra desde la tienda: se perdería el acceso.
  if (esAdmin(usuario)) {
    return { ok: false, error: "Las cuentas del panel no se eliminan desde aquí." };
  }

  const { error } = await crearClienteServidor().auth.admin.deleteUser(usuario.id);
  if (error) {
    registrar("eliminar cuenta", error.code);
    return { ok: false, error: "No pudimos eliminar tu cuenta. Intenta de nuevo." };
  }
  // "local": quita las cookies aunque el usuario ya no exista.
  const supabase = await crearClienteSesion();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
