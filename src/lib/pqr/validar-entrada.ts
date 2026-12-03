// Validación pura de una PQR. La usan el formulario y la ruta /api/pqr. Imports
// relativos porque vitest no resuelve los alias.

import {
  EMAIL,
  TIPOS_DOCUMENTO,
  type TipoDocumento,
} from "../pedidos/validar-entrada";

export const TIPOS_PQR = {
  peticion: "Petición",
  queja: "Queja",
  reclamo: "Reclamo",
  sugerencia: "Sugerencia",
} as const;

export type TipoPqr = keyof typeof TIPOS_PQR;

export const MAXIMO_MENSAJE = 2000;

export type DatosPqr = {
  tipo: TipoPqr;
  nombre: string;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  email: string;
  telefono: string;
  numeroPedido: string | null;
  mensaje: string;
  turnstileToken: string;
};

// En el orden del formulario: el primero con error recibe el foco.
export const ORDEN_CAMPOS_PQR = [
  "tipo",
  "tipoDocumento",
  "numeroDocumento",
  "nombre",
  "email",
  "telefono",
  "numeroPedido",
  "mensaje",
  "autorizaDatos",
  "turnstileToken",
] as const;

export type CampoPqr = (typeof ORDEN_CAMPOS_PQR)[number];

export type ResultadoPqr =
  | { datos: DatosPqr }
  | { errores: Partial<Record<CampoPqr, true>> };

const recortar = (valor: unknown) =>
  typeof valor === "string" ? valor.trim() : "";

export function validarCamposPqr(cuerpo: unknown): ResultadoPqr {
  const c = (
    typeof cuerpo === "object" && cuerpo !== null && !Array.isArray(cuerpo)
      ? cuerpo
      : {}
  ) as Record<string, unknown>;
  const errores: Partial<Record<CampoPqr, true>> = {};

  const tipo = recortar(c.tipo);
  if (!Object.hasOwn(TIPOS_PQR, tipo)) errores.tipo = true;

  const tipoDocumento = recortar(c.tipoDocumento);
  if (!TIPOS_DOCUMENTO.includes(tipoDocumento)) errores.tipoDocumento = true;

  const numeroDocumento = recortar(c.numeroDocumento);
  if (!/^\d{5,15}$/.test(numeroDocumento)) errores.numeroDocumento = true;

  const nombre = recortar(c.nombre);
  if (nombre.length < 3 || nombre.length > 120) errores.nombre = true;

  const email = recortar(c.email);
  if (email.length > 254 || !EMAIL.test(email)) errores.email = true;

  const telefono = recortar(c.telefono).replace(/\s+/g, "");
  if (!/^\d{10}$/.test(telefono)) errores.telefono = true;

  // Opcional, pero si se escribe debe ser un número de pedido completo.
  const numeroPedido = recortar(c.numeroPedido).toUpperCase();
  if (numeroPedido && !/^AQ-\d{4}-\d{6}$/.test(numeroPedido)) {
    errores.numeroPedido = true;
  }

  // El navegador envía \r\n; cada salto cuenta como un carácter.
  const mensaje = recortar(c.mensaje).replace(/\r\n/g, "\n");
  if (!mensaje || mensaje.length > MAXIMO_MENSAJE) errores.mensaje = true;

  // Exactamente true: ni "true" ni 1 cuentan como autorización.
  if (c.autorizaDatos !== true) errores.autorizaDatos = true;

  const turnstileToken = recortar(c.turnstileToken);
  if (!turnstileToken || turnstileToken.length > 2048) {
    errores.turnstileToken = true;
  }

  if (Object.keys(errores).length > 0) return { errores };

  return {
    datos: {
      tipo: tipo as TipoPqr,
      nombre,
      tipoDocumento: tipoDocumento as TipoDocumento,
      numeroDocumento,
      email: email.toLowerCase(),
      telefono,
      numeroPedido: numeroPedido || null,
      mensaje,
      turnstileToken,
    },
  };
}
