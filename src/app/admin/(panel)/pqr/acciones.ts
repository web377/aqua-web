"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requerirAdmin } from "@/lib/admin/acceso";
import {
  MAXIMO_RESPUESTA,
  esRadicado,
  leerRespuesta,
  mensajeDeErrorPqr,
  type EstadoPqr,
} from "@/lib/admin/estado-pqr";
import { cambiarEstadoPqr } from "@/lib/admin/pqr";
import { correoRespuestaPqr } from "@/lib/correo/eventos";

// Ninguna acción registra nada: la respuesta puede traer datos personales.
// Reciben FormData porque en desarrollo Next imprime los argumentos en la
// terminal.

export type EstadoAccionPqr = { error?: string; hecho?: boolean };

const ERROR_GENERICO = mensajeDeErrorPqr({});

async function cambiar(
  datos: FormData,
  nuevo: Exclude<EstadoPqr, "recibida">,
): Promise<EstadoAccionPqr> {
  // Primero la sesión: el actor sale de ella, nunca del formulario.
  const admin = await requerirAdmin();

  const radicado = String(datos.get("radicado") ?? "");
  if (!esRadicado(radicado)) return { error: ERROR_GENERICO };

  let respuesta: string | null = null;
  if (nuevo === "respondida") {
    const leida = leerRespuesta(String(datos.get("respuesta") ?? ""));
    if (leida === null) return { error: "Escribe la respuesta." };
    if (leida === false) {
      return { error: `La respuesta admite máximo ${MAXIMO_RESPUESTA} caracteres.` };
    }
    respuesta = leida;
  }

  try {
    const error = await cambiarEstadoPqr({
      radicado,
      nuevo,
      actor: admin.email ?? admin.id,
      respuesta,
    });
    if (error) return { error: mensajeDeErrorPqr(error) };
  } catch {
    return { error: ERROR_GENERICO };
  }

  // Solo si quedó guardada; el correo no puede hacer fallar la acción.
  if (respuesta !== null) {
    const texto = respuesta;
    after(() => correoRespuestaPqr(radicado, texto));
  }

  revalidatePath("/admin", "layout");
  return { hecho: true };
}

export async function tramitarPqr(
  _anterior: EstadoAccionPqr,
  datos: FormData,
): Promise<EstadoAccionPqr> {
  return cambiar(datos, "en_tramite");
}

export async function responderPqr(
  _anterior: EstadoAccionPqr,
  datos: FormData,
): Promise<EstadoAccionPqr> {
  return cambiar(datos, "respondida");
}

export async function cerrarPqr(
  _anterior: EstadoAccionPqr,
  datos: FormData,
): Promise<EstadoAccionPqr> {
  return cambiar(datos, "cerrada");
}
