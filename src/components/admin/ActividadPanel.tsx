"use client";

// Escribir cuenta como actividad: quien redacta una descripción o una respuesta
// no pide nada al servidor y su sesión vencería a mitad del texto. Mover el
// mouse no cuenta.
import { unstable_rethrow } from "next/navigation";
import { startTransition, useEffect } from "react";
import { renovarActividad } from "@/app/admin/acciones";
import { INTERVALO_RENOVACION_MS } from "@/lib/admin/vencimiento";

// Casillas y archivos también emiten "input", pero ahí no se está escribiendo.
const SIN_ESCRITURA = ["checkbox", "radio", "file", "range", "color", "button", "submit"];

export function ActividadPanel() {
  useEffect(() => {
    let ultima = 0;
    function alEscribir({ target }: Event) {
      const escribe =
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLInputElement && !SIN_ESCRITURA.includes(target.type));
      if (!escribe || Date.now() - ultima < INTERVALO_RENOVACION_MS) return;
      ultima = Date.now();
      startTransition(async () => {
        try {
          await renovarActividad();
        } catch (error) {
          // La redirección al ingreso (sesión vencida) sigue su curso.
          unstable_rethrow(error);
          // Sin conexión no se muestra error: taparía lo que se está escribiendo.
        }
      });
    }
    // En el documento: cubre también los campos de los diálogos.
    document.addEventListener("input", alEscribir);
    return () => document.removeEventListener("input", alEscribir);
  }, []);

  return null;
}
