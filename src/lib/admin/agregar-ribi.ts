// Reglas de "Agregar desde Ribi": validación del formulario y slug. Sin base de
// datos, para poder probarlas.

import { normalizarCodigo } from "../carrito/carrito.ts";
import { MAXIMO_DESCRIPCION, esUuid } from "./validar.ts";

export const MAXIMO_CODIGO = 40;
export const MAXIMO_NOMBRE = 120;
export const MAXIMO_VARIANTE = 60;

export type CampoAlta =
  | "codigo"
  | "destino"
  | "linea"
  | "nombre"
  | "descripcion"
  | "presentacion"
  | "aroma"
  | "producto"
  | "foto";

export type ErroresAlta = Partial<Record<CampoAlta, string>>;

export type Alta = {
  codigo: string;
  presentacion: string;
  aroma: string | null;
} & (
  | { destino: "nuevo"; linea: string; nombre: string; descripcion: string | null }
  | { destino: "existente"; producto: string }
);

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();

export function validarCodigo(valor: unknown): string | null {
  const codigo = String(valor ?? "").trim();
  return codigo && codigo.length <= MAXIMO_CODIGO ? codigo : null;
}

/** Mismo criterio de igualdad que el carrito y crear_pedido. */
export function mismoCodigo(a: string, b: string): boolean {
  return normalizarCodigo(a) === normalizarCodigo(b);
}

export function validarAlta(
  datos: FormData,
): { ok: true; alta: Alta } | { ok: false; errores: ErroresAlta } {
  const errores: ErroresAlta = {};

  const codigo = validarCodigo(datos.get("codigo"));
  if (!codigo) errores.codigo = "Escribe el código de la referencia.";

  const destino = texto(datos, "destino");
  const linea = texto(datos, "linea");
  const nombre = texto(datos, "nombre");
  const producto = texto(datos, "producto");
  // El formulario envía \r\n; el campo cuenta cada salto como un carácter.
  const descripcion = texto(datos, "descripcion").replace(/\r\n/g, "\n");

  if (destino === "nuevo") {
    if (!esUuid(linea)) errores.linea = "Elige la línea.";
    if (!nombre || nombre.length > MAXIMO_NOMBRE) {
      errores.nombre = `Escribe el nombre, máximo ${MAXIMO_NOMBRE} caracteres.`;
    }
    if (descripcion.length > MAXIMO_DESCRIPCION) {
      errores.descripcion = `La descripción admite máximo ${MAXIMO_DESCRIPCION} caracteres.`;
    }
  } else if (destino === "existente") {
    if (!esUuid(producto)) errores.producto = "Elige el producto.";
  } else {
    errores.destino = "Elige dónde se agrega.";
  }

  const presentacion = texto(datos, "presentacion");
  const aroma = texto(datos, "aroma");
  if (!presentacion || presentacion.length > MAXIMO_VARIANTE) {
    errores.presentacion = `Escribe la presentación, máximo ${MAXIMO_VARIANTE} caracteres.`;
  }
  if (aroma.length > MAXIMO_VARIANTE) {
    errores.aroma = `El aroma admite máximo ${MAXIMO_VARIANTE} caracteres.`;
  }

  if (!codigo || Object.keys(errores).length > 0) return { ok: false, errores };
  const comun = { codigo, presentacion, aroma: aroma || null };
  return {
    ok: true,
    alta:
      destino === "nuevo"
        ? { ...comun, destino, linea, nombre, descripcion: descripcion || null }
        : { ...comun, destino: "existente", producto },
  };
}

export function slugificar(nombre: string): string {
  const slug = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "producto";
}

/** El primero libre: "cloro", "cloro-2", "cloro-3"… */
export function slugLibre(base: string, ocupados: Iterable<string>): string {
  const usados = new Set(ocupados);
  let slug = base;
  for (let n = 2; usados.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}
