// Arma el payer y los ítems de la order de Mercado Pago. Funciones puras (sin
// SDK, sin red, sin logs) para poder probarlas aparte. Solo reciben datos que ya
// pasaron por la validación del pedido o salieron de la base de datos. Imports
// relativos: vitest no resuelve los alias.

const MAX_TITULO = 256;
const MAX_IDENTIFICACION = 20;
const MAX_TELEFONO = 20;

const TIPOS_IDENTIFICACION = ["CC", "CE", "NIT"] as const;

export type DatosComprador = {
  email: string;
  nombre: string;
  tipoDocumento: string;
  numeroDocumento: string;
  /** Celular de 10 dígitos. */
  telefono: string;
};

export type PayerMp = {
  email: string;
  first_name?: string;
  last_name?: string;
  entity_type: "individual" | "association";
  identification?: { type: string; number: string };
  phone?: { area_code: string; number: string };
};

export type ArticuloPedido = {
  nombre: string;
  presentacion: string;
  aroma: string | null;
  cantidad: number;
  precioUnitarioCop: number;
};

export type ItemMp = {
  title: string;
  quantity: number;
  unit_price: string;
  currency_id: "COP";
};

const recortar = (texto: string, maximo: number) => texto.trim().slice(0, maximo).trim();

/**
 * Separa el nombre completo en nombre y apellido. El checkout tiene un solo
 * campo, así que se usa una regla razonable para nombres colombianos: con 4 o
 * más palabras, las dos últimas son los apellidos; con 3, la primera es el
 * nombre y el resto los apellidos; con 2, nombre y apellido; con 1, solo nombre.
 */
export function separarNombre(nombreCompleto: string): { nombre: string; apellido: string | null } {
  const palabras = nombreCompleto.trim().split(/\s+/).filter(Boolean);
  if (palabras.length <= 1) return { nombre: palabras[0] ?? "", apellido: null };
  const corte = palabras.length >= 4 ? palabras.length - 2 : 1;
  return {
    nombre: palabras.slice(0, corte).join(" "),
    apellido: palabras.slice(corte).join(" "),
  };
}

export function armarPayer(c: DatosComprador): PayerMp {
  const esNit = c.tipoDocumento === "NIT";
  const payer: PayerMp = {
    email: c.email,
    entity_type: esNit ? "association" : "individual",
  };

  if (esNit) {
    // A una empresa no se le separa el nombre: va completo como razón social.
    const razon = recortar(c.nombre, MAX_TITULO);
    if (razon) payer.first_name = razon;
  } else {
    const { nombre, apellido } = separarNombre(c.nombre);
    if (nombre) payer.first_name = recortar(nombre, MAX_TITULO);
    if (apellido) payer.last_name = recortar(apellido, MAX_TITULO);
  }

  // Solo CC, CE o NIT; cualquier otro tipo viaja sin identificación.
  const numero = recortar(c.numeroDocumento.replace(/\s+/g, ""), MAX_IDENTIFICACION);
  if ((TIPOS_IDENTIFICACION as readonly string[]).includes(c.tipoDocumento) && numero) {
    payer.identification = { type: c.tipoDocumento, number: numero };
  }

  const celular = c.telefono.replace(/\D/g, "").slice(0, MAX_TELEFONO);
  if (celular) payer.phone = { area_code: "57", number: celular };

  return payer;
}

function titulo(a: ArticuloPedido): string {
  const partes = [a.nombre, a.presentacion, a.aroma].filter((p): p is string => !!p && !!p.trim());
  return recortar(partes.join(" - "), MAX_TITULO);
}

/**
 * Ítems de la order: los productos reales del pedido más una línea de domicilio
 * cuando cobra. Si la suma no es exactamente el total (o falta algún dato), se
 * vuelve al ítem único del pedido: Mercado Pago rechaza una order cuyos ítems no
 * cuadran con el monto.
 */
export function armarItems(datos: {
  numero: string;
  totalCop: number;
  articulos?: ArticuloPedido[];
  domicilioCop?: number;
}): ItemMp[] {
  const unico: ItemMp[] = [
    {
      title: recortar(`Pedido ${datos.numero}`, MAX_TITULO),
      quantity: 1,
      unit_price: String(datos.totalCop),
      currency_id: "COP",
    },
  ];

  const articulos = datos.articulos ?? [];
  const domicilio = datos.domicilioCop ?? 0;
  if (articulos.length === 0) return unico;

  const valido = (n: number, minimo: number) => Number.isInteger(n) && n >= minimo;
  const datosValidos =
    valido(domicilio, 0) &&
    articulos.every((a) => valido(a.cantidad, 1) && valido(a.precioUnitarioCop, 0) && titulo(a) !== "");
  if (!datosValidos) return unico;

  const suma =
    articulos.reduce((acc, a) => acc + a.cantidad * a.precioUnitarioCop, 0) + domicilio;
  if (suma !== datos.totalCop) return unico;

  const items: ItemMp[] = articulos.map((a) => ({
    title: titulo(a),
    quantity: a.cantidad,
    unit_price: String(a.precioUnitarioCop),
    currency_id: "COP",
  }));
  if (domicilio > 0) {
    items.push({ title: "Domicilio", quantity: 1, unit_price: String(domicilio), currency_id: "COP" });
  }
  return items;
}
