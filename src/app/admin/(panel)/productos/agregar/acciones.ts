"use server";

import { updateTag } from "next/cache";
import { requerirAdmin } from "@/lib/admin/acceso";
import {
  mismoCodigo,
  slugificar,
  slugLibre,
  validarAlta,
  validarCodigo,
  type ErroresAlta,
} from "@/lib/admin/agregar-ribi";
import { guardarFoto } from "@/lib/imagenes/guardar";
import { ImagenInvalida, procesarImagen } from "@/lib/imagenes/procesar";
import { MAXIMO_BYTES_FOTO } from "@/lib/imagenes/reduccion";
import { leerParametros } from "@/lib/ribi/config";
import {
  consultarReferenciaRibi,
  type MotivoRechazo,
  type ReferenciaRibi,
} from "@/lib/ribi/referencia";
import { clienteRibi } from "@/lib/ribi/servidor";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Ninguna acción registra nada.

const ERROR = "No pudimos completar la acción. Intenta de nuevo.";
const TAMANO_PAGINA = 1000;
const DUPLICADO = "23505";

const MOTIVOS: Record<MotivoRechazo, string> = {
  NO_EXISTE: "Ribi no tiene ninguna referencia con ese código.",
  INACTIVA: "La referencia está inactiva en Ribi.",
  SIN_PRECIO: "La referencia no tiene un precio válido en la lista de precios de la web.",
};

type Supabase = ReturnType<typeof crearClienteServidor>;
type YaExiste = { id: string; nombre: string };

export type EstadoConsulta = {
  error?: string;
  yaExiste?: YaExiste;
  referencia?: ReferenciaRibi;
};

export type EstadoAlta = {
  error?: string;
  errores?: ErroresAlta;
  yaExiste?: YaExiste;
  creado?: { id: string; mensaje: string };
};

// El producto que ya tiene ese código, si lo hay.
async function buscarEnLaWeb(supabase: Supabase, codigo: string): Promise<YaExiste | null> {
  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await supabase
      .from("variantes")
      .select("codigo_ribi, producto_id, productos(nombre)")
      .order("id")
      .range(desde, desde + TAMANO_PAGINA - 1);
    if (error) throw new Error("variantes_consulta_fallida");
    const filas = data as unknown as {
      codigo_ribi: string;
      producto_id: string;
      productos: { nombre: string };
    }[];
    const igual = filas.find((f) => mismoCodigo(f.codigo_ribi, codigo));
    if (igual) return { id: igual.producto_id, nombre: igual.productos.nombre };
    if (filas.length < TAMANO_PAGINA) return null;
  }
}

async function consultar(supabase: Supabase, codigo: string): Promise<EstadoConsulta> {
  const enWeb = await buscarEnLaWeb(supabase, codigo);
  if (enWeb) return { yaExiste: enWeb };

  let consulta;
  try {
    consulta = await consultarReferenciaRibi(
      clienteRibi(),
      codigo,
      leerParametros(process.env).listaPrecio,
    );
  } catch (error) {
    // Solo el código: el mensaje podría traer detalles de la conexión.
    const motivo = (error as { code?: unknown }).code;
    return {
      error: `No pudimos consultar Ribi${typeof motivo === "string" ? ` (${motivo})` : ""}.`,
    };
  }
  if (!consulta.ok) return { error: MOTIVOS[consulta.motivo] };

  // Ribi puede escribir el código distinto a como se tecleó.
  const otra = await buscarEnLaWeb(supabase, consulta.referencia.codigo);
  return otra ? { yaExiste: otra } : { referencia: consulta.referencia };
}

export async function consultarReferencia(datos: FormData): Promise<EstadoConsulta> {
  await requerirAdmin();
  const codigo = validarCodigo(datos.get("codigo"));
  if (!codigo) return { error: "Escribe el código de la referencia." };
  try {
    return await consultar(crearClienteServidor(), codigo);
  } catch {
    return { error: ERROR };
  }
}

export async function agregarDesdeRibi(datos: FormData): Promise<EstadoAlta> {
  await requerirAdmin();

  const validado = validarAlta(datos);
  if (!validado.ok) return { errores: validado.errores };
  const { alta } = validado;

  try {
    const supabase = crearClienteServidor();
    // Se vuelve a consultar: nombre, precio e IVA nunca vienen del navegador.
    const consulta = await consultar(supabase, alta.codigo);
    if (!consulta.referencia) {
      return { error: consulta.error, yaExiste: consulta.yaExiste };
    }
    const { referencia } = consulta;

    // La foto se valida antes de crear nada.
    let foto: Buffer | null = null;
    const archivo = datos.get("foto");
    if (alta.destino === "nuevo" && archivo instanceof File && archivo.size > 0) {
      if (archivo.size > MAXIMO_BYTES_FOTO) {
        return { errores: { foto: "La foto pesa demasiado. Intenta con otra." } };
      }
      try {
        foto = await procesarImagen(new Uint8Array(await archivo.arrayBuffer()));
      } catch (error) {
        if (!(error instanceof ImagenInvalida)) throw error;
        return { errores: { foto: "El archivo no es una imagen JPG, PNG o WebP válida." } };
      }
    }

    const variante = {
      codigo_ribi: referencia.codigo,
      nombre_ribi: referencia.nombre,
      presentacion: alta.presentacion,
      aroma: alta.aroma,
      precio_cop: referencia.precio,
      iva_porcentaje: referencia.iva,
      precio_actualizado_en: new Date().toISOString(),
    };

    if (alta.destino === "existente") {
      const producto = await supabase
        .from("productos")
        .select("publicado, variantes(orden)")
        .eq("id", alta.producto)
        .maybeSingle();
      if (producto.error) return { error: ERROR };
      if (!producto.data) return { errores: { producto: "Ese producto ya no existe." } };
      const { publicado, variantes } = producto.data as unknown as {
        publicado: boolean;
        variantes: { orden: number }[];
      };
      const { error } = await supabase.from("variantes").insert({
        ...variante,
        producto_id: alta.producto,
        orden: Math.max(-1, ...variantes.map((v) => v.orden)) + 1,
        // En un producto publicado entra agotada: así no se vende sin revisarla.
        disponible: !publicado,
      });
      if (error) {
        return error.code === DUPLICADO
          ? { errores: { presentacion: "Ese producto ya tiene esa presentación y aroma." } }
          : { error: ERROR };
      }
      updateTag("catalogo");
      return {
        creado: {
          id: alta.producto,
          mensaje: publicado
            ? "Presentación agregada como Agotado. Márcala disponible cuando la revises."
            : "Presentación agregada. El producto sigue oculto en la tienda.",
        },
      };
    }

    const base = slugificar(alta.nombre);
    const slugs = await supabase.from("productos").select("slug").like("slug", `${base}%`);
    if (slugs.error) return { error: ERROR };
    const creado = await supabase
      .from("productos")
      .insert({
        slug: slugLibre(
          base,
          slugs.data.map((p) => p.slug as string),
        ),
        nombre: alta.nombre,
        linea_id: alta.linea,
        descripcion: alta.descripcion,
        publicado: false,
      })
      .select("id")
      .single();
    if (creado.error) return { error: ERROR };
    const id = creado.data.id as string;

    const insertada = await supabase.from("variantes").insert({ ...variante, producto_id: id });
    if (insertada.error) {
      // Sin presentación el producto no sirve: se deshace lo recién creado.
      await supabase.from("productos").delete().eq("id", id);
      return { error: ERROR };
    }

    let mensaje = "Producto creado. Está oculto en la tienda hasta que lo publiques.";
    if (foto) {
      try {
        await guardarFoto(supabase, id, null, foto);
      } catch {
        mensaje += " La foto no se pudo guardar: súbela desde el producto.";
      }
    }
    updateTag("catalogo");
    return { creado: { id, mensaje } };
  } catch {
    return { error: ERROR };
  }
}
