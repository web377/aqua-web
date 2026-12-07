// Validación pura de la entrada del pedido. Todo lo que llega del navegador es
// desconocido hasta pasar por aquí. Imports relativos para poder probarlo con
// vitest (no resuelve los alias).

import ciudades from "../../../data/ciudades-ribi.json";
import { sanear, type LineaCarrito } from "../carrito/carrito";
import { esCoordenadaValida } from "../domicilio/buscar-zona";

export type TipoDocumento = "CC" | "CE" | "NIT";

export type Entrega =
  | { metodo: "recoger_en_tienda" }
  | {
      metodo: "domicilio";
      departamentoId: string;
      departamento: string;
      ciudadId: string;
      ciudad: string;
      direccion: string;
      indicaciones: string | null;
      /** Punto de entrega. La zona y la tarifa las calcula el servidor. */
      lat: number;
      lng: number;
    }
  | {
      metodo: "envio_otra_ciudad";
      departamentoId: string;
      departamento: string;
      ciudadId: string;
      ciudad: string;
      direccion: string;
      indicaciones: string | null;
    };

export type DatosPedido = {
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  /** Con CC o CE siempre "RS". */
  regimen: Regimen;
  nombre: string;
  email: string;
  telefono: string;
  entrega: Entrega;
  lineas: LineaCarrito[];
  turnstileToken: string;
  claveIdempotencia: string;
};

export type ResultadoEntrada =
  | { ok: true; datos: DatosPedido }
  | { ok: false; campo: string };

// Villavicencio en Ribisoft (DANE): ahí se entrega por domicilio o se recoge,
// no por envío a otra ciudad.
const DEPARTAMENTO_VILLAVICENCIO = "50";
const CIUDAD_VILLAVICENCIO = "001";

export const TIPOS_DOCUMENTO: readonly string[] = ["CC", "CE", "NIT"];

// Régimen tributario de las empresas, con los códigos de Ribisoft.
export const REGIMENES = [
  { codigo: "RS", nombre: "No responsable de IVA" },
  { codigo: "RSTN", nombre: "RST no responsable de IVA" },
  { codigo: "RSTS", nombre: "RST responsable de IVA" },
  { codigo: "RC", nombre: "Responsable de IVA" },
  { codigo: "GC", nombre: "Gran contribuyente" },
] as const;

export type Regimen = (typeof REGIMENES)[number]["codigo"];

const esRegimen = (valor: unknown): valor is Regimen =>
  REGIMENES.some((r) => r.codigo === valor);
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type Campo =
  | "cuerpo"
  | "tipoDocumento"
  | "numeroDocumento"
  | "regimen"
  | "nombre"
  | "email"
  | "telefono"
  | "metodoEntrega"
  | "departamentoId"
  | "ciudadId"
  | "direccion"
  | "ubicacion"
  | "indicaciones"
  | "lineas"
  | "autorizaDatos"
  | "turnstileToken"
  | "claveIdempotencia";

// Orden en que se informa el primer error. Es el mismo en que se revisaban los
// campos cuando solo se devolvía uno.
export const ORDEN_CAMPOS: readonly Campo[] = [
  "cuerpo",
  "tipoDocumento",
  "numeroDocumento",
  "regimen",
  "nombre",
  "email",
  "telefono",
  "metodoEntrega",
  "departamentoId",
  "ciudadId",
  "direccion",
  "ubicacion",
  "indicaciones",
  "lineas",
  "autorizaDatos",
  "turnstileToken",
  "claveIdempotencia",
];

export type ResultadoCampos =
  | { datos: DatosPedido }
  | { errores: Partial<Record<Campo, true>> };

function texto(valor: unknown): string | null {
  return typeof valor === "string" ? valor.trim() : null;
}

export type Direccion = {
  departamentoId: string;
  departamento: string;
  ciudadId: string;
  ciudad: string;
  direccion: string;
  indicaciones: string | null;
};

export type CampoDireccion = "departamentoId" | "ciudadId" | "direccion" | "indicaciones";

export function esVillavicencio(departamentoId: string, ciudadId: string): boolean {
  return departamentoId === DEPARTAMENTO_VILLAVICENCIO && ciudadId === CIUDAD_VILLAVICENCIO;
}

/** Todas las ciudades del departamento: las que se pueden guardar en la cuenta. */
export function ciudadesDe(departamentoId: string) {
  return ciudades.departamentos.find((d) => d.id === departamentoId)?.ciudades ?? [];
}

/** Ciudades de "Envío a otra ciudad": Villavicencio va por Domicilio. */
export function ciudadesDeEnvio(departamentoId: string) {
  return ciudadesDe(departamentoId).filter((c) => !esVillavicencio(departamentoId, c.id));
}

/** Dirección e indicaciones: mismas reglas en domicilio y en envío. */
function leerTextosDireccion(
  c: Record<string, unknown>,
  errores: { direccion?: true; indicaciones?: true },
) {
  const direccion = texto(c.direccion);
  if (direccion === null || direccion.length < 5 || direccion.length > 200) {
    errores.direccion = true;
  }

  let indicaciones: string | null = null;
  if (c.indicaciones !== undefined && c.indicaciones !== null) {
    const t = texto(c.indicaciones);
    if (t === null || t.length > 300) errores.indicaciones = true;
    else indicaciones = t === "" ? null : t;
  }
  return { direccion, indicaciones };
}

// La usan el envío del checkout y las direcciones de la cuenta; solo cambian las
// ciudades permitidas. Sin indicarlas rige la regla del envío, la más estricta.
export function validarCamposDireccion(
  c: Record<string, unknown>,
  ciudadesPermitidas: typeof ciudadesDe = ciudadesDeEnvio,
): {
  direccion: Direccion | null;
  errores: Partial<Record<CampoDireccion, true>>;
} {
  const errores: Partial<Record<CampoDireccion, true>> = {};
  const departamentoId = texto(c.departamentoId);
  const departamento = ciudades.departamentos.find((d) => d.id === departamentoId);
  // Sin departamento válido no se puede revisar la ciudad: solo se marca el departamento.
  const ciudadId = texto(c.ciudadId);
  const ciudad = departamento && ciudadesPermitidas(departamento.id).find((x) => x.id === ciudadId);
  if (!departamento) errores.departamentoId = true;
  else if (!ciudad) errores.ciudadId = true;

  const { direccion, indicaciones } = leerTextosDireccion(c, errores);

  if (Object.keys(errores).length > 0 || !departamento || !ciudad || direccion === null) {
    return { direccion: null, errores };
  }
  return {
    direccion: {
      departamentoId: departamento.id,
      departamento: departamento.nombre,
      ciudadId: ciudad.id,
      ciudad: ciudad.nombre,
      direccion,
      indicaciones,
    },
    errores,
  };
}

// Revisa todos los campos y devuelve todos los errores, para mostrarlos juntos.
export function validarCamposPedido(cuerpo: unknown): ResultadoCampos {
  if (typeof cuerpo !== "object" || cuerpo === null || Array.isArray(cuerpo)) {
    return { errores: { cuerpo: true } };
  }
  const c = cuerpo as Record<string, unknown>;
  const errores: Partial<Record<Campo, true>> = {};

  const tipoValido =
    typeof c.tipoDocumento === "string" && TIPOS_DOCUMENTO.includes(c.tipoDocumento);
  if (!tipoValido) errores.tipoDocumento = true;

  // El NIT va sin dígito de verificación, así que también son solo dígitos.
  const numeroDocumento = texto(c.numeroDocumento);
  if (numeroDocumento === null || !/^\d{5,15}$/.test(numeroDocumento)) {
    errores.numeroDocumento = true;
  }

  // Solo las empresas declaran régimen; con CC o CE se ignora lo que llegue.
  let regimen: Regimen = "RS";
  if (c.tipoDocumento === "NIT") {
    if (esRegimen(c.regimen)) regimen = c.regimen;
    else errores.regimen = true;
  }

  const nombre = texto(c.nombre);
  if (nombre === null || nombre.length < 3 || nombre.length > 120) {
    errores.nombre = true;
  }

  const emailTexto = texto(c.email);
  if (emailTexto === null || emailTexto.length > 254 || !EMAIL.test(emailTexto)) {
    errores.email = true;
  }

  // Se aceptan espacios al escribirlo ("300 123 4567"); se guarda sin ellos.
  const telefono =
    typeof c.telefono === "string" ? c.telefono.replace(/\s+/g, "") : null;
  if (telefono === null || !/^\d{10}$/.test(telefono)) errores.telefono = true;

  let entrega: Entrega | null = null;
  if (c.metodoEntrega === "recoger_en_tienda") {
    // No se guarda dirección al recoger en tienda.
    entrega = { metodo: "recoger_en_tienda" };
  } else if (c.metodoEntrega === "envio_otra_ciudad") {
    const r = validarCamposDireccion(c);
    Object.assign(errores, r.errores);
    if (r.direccion) entrega = { metodo: "envio_otra_ciudad", ...r.direccion };
  } else if (c.metodoEntrega === "domicilio") {
    // Solo Villavicencio: la ciudad no se lee del cuerpo, como tampoco la zona
    // ni la tarifa.
    const { direccion, indicaciones } = leerTextosDireccion(c, errores);
    const ubicado = esCoordenadaValida(c.lat, c.lng);
    if (!ubicado) errores.ubicacion = true;
    if (ubicado && direccion !== null) {
      const departamento = ciudades.departamentos.find((d) => d.id === DEPARTAMENTO_VILLAVICENCIO);
      const ciudad = departamento?.ciudades.find((x) => x.id === CIUDAD_VILLAVICENCIO);
      entrega = {
        metodo: "domicilio",
        departamentoId: DEPARTAMENTO_VILLAVICENCIO,
        departamento: departamento?.nombre ?? "Meta",
        ciudadId: CIUDAD_VILLAVICENCIO,
        ciudad: ciudad?.nombre ?? "Villavicencio",
        direccion,
        indicaciones,
        lat: c.lat as number,
        lng: c.lng as number,
      };
    }
  } else {
    errores.metodoEntrega = true;
  }

  const lineas = sanear(c.lineas);
  if (lineas.length === 0) errores.lineas = true;

  // Exactamente true: ni "true" ni 1 cuentan como autorización.
  if (c.autorizaDatos !== true) errores.autorizaDatos = true;

  if (typeof c.turnstileToken !== "string" || c.turnstileToken.trim() === "") {
    errores.turnstileToken = true;
  }

  if (
    typeof c.claveIdempotencia !== "string" ||
    !UUID_V4.test(c.claveIdempotencia)
  ) {
    errores.claveIdempotencia = true;
  }

  if (Object.keys(errores).length > 0 || !entrega) return { errores };

  return {
    datos: {
      tipoDocumento: c.tipoDocumento as TipoDocumento,
      numeroDocumento: numeroDocumento as string,
      regimen,
      nombre: nombre as string,
      email: (emailTexto as string).toLowerCase(),
      telefono: telefono as string,
      entrega,
      lineas,
      turnstileToken: (c.turnstileToken as string).trim(),
      claveIdempotencia: (c.claveIdempotencia as string).toLowerCase(),
    },
  };
}

export function validarEntradaPedido(cuerpo: unknown): ResultadoEntrada {
  const r = validarCamposPedido(cuerpo);
  if ("datos" in r) return { ok: true, datos: r.datos };
  const campo = ORDEN_CAMPOS.find((c) => r.errores[c]);
  return { ok: false, campo: campo ?? "cuerpo" };
}
