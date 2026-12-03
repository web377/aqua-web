// Validación pura de "Mis datos" y de las direcciones guardadas. La usan los
// formularios y las acciones del servidor, con las mismas reglas del checkout.

import {
  TIPOS_DOCUMENTO,
  validarCamposDireccion,
  type CampoDireccion,
  type Direccion,
  type TipoDocumento,
} from "../pedidos/validar-entrada";

export const MAXIMO_DIRECCIONES = 5;

export type DatosCliente = {
  nombre: string;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  telefono: string;
};

// En el orden del formulario: el primero con error recibe el foco.
export const ORDEN_CAMPOS_CLIENTE = [
  "tipoDocumento",
  "numeroDocumento",
  "nombre",
  "telefono",
] as const;

export type CampoCliente = (typeof ORDEN_CAMPOS_CLIENTE)[number];

export const ORDEN_CAMPOS_DIRECCION: readonly CampoDireccion[] = [
  "departamentoId",
  "ciudadId",
  "direccion",
  "indicaciones",
];

const recortar = (valor: unknown) => (typeof valor === "string" ? valor.trim() : "");

export function validarDatosCliente(
  c: Record<string, unknown>,
): { datos: DatosCliente } | { errores: Partial<Record<CampoCliente, true>> } {
  const errores: Partial<Record<CampoCliente, true>> = {};

  const tipoDocumento = recortar(c.tipoDocumento);
  if (!TIPOS_DOCUMENTO.includes(tipoDocumento)) errores.tipoDocumento = true;

  const numeroDocumento = recortar(c.numeroDocumento);
  if (!/^\d{5,15}$/.test(numeroDocumento)) errores.numeroDocumento = true;

  const nombre = recortar(c.nombre);
  if (nombre.length < 3 || nombre.length > 120) errores.nombre = true;

  const telefono = recortar(c.telefono).replace(/\s+/g, "");
  if (!/^\d{10}$/.test(telefono)) errores.telefono = true;

  if (Object.keys(errores).length > 0) return { errores };
  return {
    datos: {
      nombre,
      tipoDocumento: tipoDocumento as TipoDocumento,
      numeroDocumento,
      telefono,
    },
  };
}

export function validarDireccion(
  c: Record<string, unknown>,
): { datos: Direccion } | { errores: Partial<Record<CampoDireccion, true>> } {
  const { direccion, errores } = validarCamposDireccion(c);
  return direccion ? { datos: direccion } : { errores };
}

/** El servidor la revisa antes de agregar; editar no cuenta contra el máximo. */
export function puedeAgregarDireccion(guardadas: number): boolean {
  return guardadas < MAXIMO_DIRECCIONES;
}
