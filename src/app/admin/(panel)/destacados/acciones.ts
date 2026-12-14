"use server";

import { updateTag } from "next/cache";
import { requerirAdmin } from "@/lib/admin/acceso";
import { esUuid } from "@/lib/admin/validar";
import { SECCIONES, leerSeccion } from "@/lib/admin/destacados";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type EstadoDestacados = { error?: string; mensaje?: string };

const ERROR = "No pudimos guardar el cambio. Intenta de nuevo.";
const OPERACIONES = ["agregar", "quitar", "subir", "bajar"] as const;

export async function cambiarDestacados(
  _anterior: EstadoDestacados,
  datos: FormData,
): Promise<EstadoDestacados> {
  await requerirAdmin();

  const seccion = SECCIONES.find((s) => s.id === datos.get("seccion"));
  const operacion = OPERACIONES.find((o) => o === datos.get("operacion"));
  const id = String(datos.get("producto") ?? "");
  if (operacion === "agregar" && id === "") {
    return { error: "Elige un producto." };
  }
  if (!seccion || !operacion || !esUuid(id)) return { error: ERROR };

  try {
    const supabase = crearClienteServidor();
    const actuales = await leerSeccion(supabase, seccion);
    const ids = actuales.map((p) => p.id);
    const posicion = ids.indexOf(id);

    if (operacion === "quitar") {
      const { error } = await supabase
        .from("productos")
        .update({ [seccion.marca]: false })
        .eq("id", id);
      if (error) return { error: ERROR };
    } else {
      // Nuevo orden completo de la sección.
      if (operacion === "agregar") {
        if (posicion === -1) ids.push(id);
      } else {
        const destino = posicion + (operacion === "subir" ? -1 : 1);
        if (posicion === -1 || destino < 0 || destino >= ids.length) {
          return { error: "La lista cambió. Recarga la página." };
        }
        [ids[posicion], ids[destino]] = [ids[destino], ids[posicion]];
      }

      // Se numera 0, 1, 2… y solo se escriben las filas que cambian.
      const ordenPorId = new Map(actuales.map((p) => [p.id, p.orden]));
      for (const [orden, productoId] of ids.entries()) {
        if (ordenPorId.get(productoId) === orden) continue;
        const { data, error } = await supabase
          .from("productos")
          .update({ [seccion.marca]: true, [seccion.orden]: orden })
          .eq("id", productoId)
          .select("id");
        if (error || data?.length !== 1) return { error: ERROR };
      }
    }
  } catch {
    return { error: ERROR };
  }

  updateTag("catalogo");
  const mensajes = {
    agregar: "¡Listo! Producto agregado.",
    quitar: "Listo, quitamos el producto.",
    subir: "Listo, orden actualizado.",
    bajar: "Listo, orden actualizado.",
  };
  return { mensaje: mensajes[operacion] };
}
