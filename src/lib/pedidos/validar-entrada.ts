// Validación pura de la entrada del pedido. Todo lo que llega del navegador es
// desconocido hasta pasar por aquí. Imports relativos para poder probarlo con
// vitest (no resuelve los alias).

import ciudades from "../../../data/ciudades-ribi.json";
import { sanear, type LineaCarrito } from "../carrito/carrito";

export type TipoDocumento = "CC" | "CE" | "NIT";

export type Entrega =
  | { metodo: "recoger_en_tienda" }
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

const TIPOS_DOCUMENTO: readonly string[] = ["CC", "CE", "NIT"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const fallo = (campo: string): ResultadoEntrada => ({ ok: false, campo });

function texto(valor: unknown): string | null {
  return typeof valor === "string" ? valor.trim() : null;
}

export function validarEntradaPedido(cuerpo: unknown): ResultadoEntrada {
  if (typeof cuerpo !== "object" || cuerpo === null || Array.isArray(cuerpo)) {
    return fallo("cuerpo");
  }
  const c = cuerpo as Record<string, unknown>;

  if (
    typeof c.tipoDocumento !== "string" ||
    !TIPOS_DOCUMENTO.includes(c.tipoDocumento)
  ) {
    return fallo("tipoDocumento");
  }
  const tipoDocumento = c.tipoDocumento as TipoDocumento;

  // El NIT va sin dígito de verificación, así que también son solo dígitos.
  const numeroDocumento = texto(c.numeroDocumento);
  if (numeroDocumento === null || !/^\d{5,15}$/.test(numeroDocumento)) {
    return fallo("numeroDocumento");
  }

  const nombre = texto(c.nombre);
  if (nombre === null || nombre.length < 3 || nombre.length > 120) {
    return fallo("nombre");
  }

  const emailTexto = texto(c.email);
  if (emailTexto === null || emailTexto.length > 254 || !EMAIL.test(emailTexto)) {
    return fallo("email");
  }
  const email = emailTexto.toLowerCase();

  // Se aceptan espacios al escribirlo ("300 123 4567"); se guarda sin ellos.
  const telefono =
    typeof c.telefono === "string" ? c.telefono.replace(/\s+/g, "") : null;
  if (telefono === null || !/^\d{10}$/.test(telefono)) return fallo("telefono");

  let entrega: Entrega;
  if (c.metodoEntrega === "recoger_en_tienda") {
    // No se guarda dirección al recoger en tienda.
    entrega = { metodo: "recoger_en_tienda" };
  } else if (c.metodoEntrega === "envio_otra_ciudad") {
    const departamentoId = texto(c.departamentoId);
    const departamento = ciudades.departamentos.find(
      (d) => d.id === departamentoId,
    );
    if (!departamento) return fallo("departamentoId");

    const ciudadId = texto(c.ciudadId);
    const ciudad = departamento.ciudades.find((x) => x.id === ciudadId);
    if (
      !ciudad ||
      (departamento.id === DEPARTAMENTO_VILLAVICENCIO &&
        ciudad.id === CIUDAD_VILLAVICENCIO)
    ) {
      return fallo("ciudadId");
    }

    const direccion = texto(c.direccion);
    if (direccion === null || direccion.length < 5 || direccion.length > 200) {
      return fallo("direccion");
    }

    let indicaciones: string | null = null;
    if (c.indicaciones !== undefined && c.indicaciones !== null) {
      const t = texto(c.indicaciones);
      if (t === null || t.length > 300) return fallo("indicaciones");
      indicaciones = t === "" ? null : t;
    }

    entrega = {
      metodo: "envio_otra_ciudad",
      departamentoId: departamento.id,
      departamento: departamento.nombre,
      ciudadId: ciudad.id,
      ciudad: ciudad.nombre,
      direccion,
      indicaciones,
    };
  } else {
    // Incluye "domicilio": se conecta cuando esté el mapa.
    return fallo("metodoEntrega");
  }

  const lineas = sanear(c.lineas);
  if (lineas.length === 0) return fallo("lineas");

  // Exactamente true: ni "true" ni 1 cuentan como autorización.
  if (c.autorizaDatos !== true) return fallo("autorizaDatos");

  if (typeof c.turnstileToken !== "string" || c.turnstileToken.trim() === "") {
    return fallo("turnstileToken");
  }

  if (
    typeof c.claveIdempotencia !== "string" ||
    !UUID_V4.test(c.claveIdempotencia)
  ) {
    return fallo("claveIdempotencia");
  }

  return {
    ok: true,
    datos: {
      tipoDocumento,
      numeroDocumento,
      nombre,
      email,
      telefono,
      entrega,
      lineas,
      turnstileToken: c.turnstileToken.trim(),
      claveIdempotencia: c.claveIdempotencia.toLowerCase(),
    },
  };
}
