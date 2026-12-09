// Arma los cuerpos de POST /api/Clientes y POST /api/Pedidos a partir de un
// pedido de la web. Funciones puras: lo que no está definido es un error, nunca
// un valor inventado.

import { business } from "../../../content/business.ts";
import type { Regimen } from "../pedidos/validar-entrada.ts";
import type { ParametrosRibi } from "./config.ts";

export type PedidoParaRibi = {
  numero: string;
  tipo_documento: "CC" | "CE" | "NIT";
  numero_documento: string;
  /** null en los pedidos anteriores a que se guardara. */
  regimen: Regimen | null;
  nombre: string;
  email: string;
  telefono: string;
  metodo_entrega: "domicilio" | "recoger_en_tienda" | "envio_otra_ciudad";
  id_departamento_ribi: string | null;
  id_ciudad_ribi: string | null;
  direccion: string | null;
  domicilio_cop: number;
  items: {
    codigo_ribi: string;
    cantidad: number;
    /** Con IVA incluido. */
    precio_unitario_cop: number;
    iva_porcentaje: number | null;
  }[];
};

export type ClienteNuevoRibi = {
  idCliente: string;
  nombres: string;
  idTipoTercero: string;
  tipo: string;
  idPais: string;
  idCiudad: string;
  idDepartamento: string;
  direccion: string;
  telefono: string;
  email: string;
  listaPrecio: number;
  /** Solo con NIT: Ribi pide que lo enviemos nosotros. */
  dv?: string;
};

export type PedidoNuevoRibi = {
  nit: string;
  idUsuario: string;
  idBodega: string;
  vendedor: string;
  idCentroCosto: string;
  observaciones: string;
  detalle: { idReferencia: string; cantidad: number; valor: number; iva: number }[];
};

export class ErrorArmado extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = "ErrorArmado";
    this.code = code;
  }
}

const TIPOS_DE_TERCERO = { CC: "13", CE: "22", NIT: "31" } as const;
// Villavicencio, Meta.
const CIUDAD_LOCAL = "001";
const DEPARTAMENTO_LOCAL = "50";
const COLOMBIA = "169";

const PESOS_DV = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];

/**
 * Dígito de verificación de un NIT (algoritmo de la DIAN). Recibe el NIT solo
 * con dígitos, sin el de verificación.
 */
export function digitoVerificacion(nit: string): string {
  if (!/^\d{1,15}$/.test(nit)) throw new ErrorArmado("NIT_INVALIDO");
  let suma = 0;
  // De derecha a izquierda: el último dígito lleva el primer peso.
  for (let i = 0; i < nit.length; i++) {
    suma += Number(nit[nit.length - 1 - i]) * PESOS_DV[i];
  }
  const r = suma % 11;
  return String(r > 1 ? 11 - r : r);
}

export function armarCliente(
  pedido: PedidoParaRibi,
  parametros: ParametrosRibi,
): ClienteNuevoRibi {
  // Los pedidos sin régimen guardado: una persona natural es RS; el de una
  // empresa no se puede suponer.
  const regimen = pedido.regimen ?? (pedido.tipo_documento === "NIT" ? null : "RS");
  if (!regimen) throw new ErrorArmado("REGIMEN_NIT_PENDIENTE");
  // Ribi exige dirección y un pedido para recoger no la tiene: va la de la tienda.
  const direccion =
    pedido.metodo_entrega === "recoger_en_tienda" ? business.address.street : pedido.direccion;
  if (!direccion) throw new ErrorArmado("DIRECCION_PENDIENTE");

  const local = pedido.metodo_entrega !== "envio_otra_ciudad";
  const idCiudad = local ? CIUDAD_LOCAL : pedido.id_ciudad_ribi;
  const idDepartamento = local ? DEPARTAMENTO_LOCAL : pedido.id_departamento_ribi;
  if (!idCiudad || !idDepartamento) throw new ErrorArmado("CIUDAD_PENDIENTE");

  return {
    idCliente: pedido.numero_documento,
    nombres: pedido.nombre,
    idTipoTercero: TIPOS_DE_TERCERO[pedido.tipo_documento],
    tipo: regimen,
    idPais: COLOMBIA,
    idCiudad,
    idDepartamento,
    direccion,
    telefono: pedido.telefono,
    email: pedido.email,
    listaPrecio: parametros.listaPrecio,
    ...(pedido.tipo_documento === "NIT" ? { dv: digitoVerificacion(pedido.numero_documento) } : {}),
  };
}

export function armarPedido(
  pedido: PedidoParaRibi,
  parametros: ParametrosRibi,
  idUsuario: string,
): PedidoNuevoRibi {
  const { bodega, vendedor, centroCosto } = parametros;
  if (!bodega) throw new ErrorArmado("BODEGA_PENDIENTE");
  if (!vendedor) throw new ErrorArmado("VENDEDOR_PENDIENTE");
  if (!centroCosto) throw new ErrorArmado("CENTRO_COSTO_PENDIENTE");
  const incluyeIva = parametros.valorIncluyeIva;
  if (incluyeIva === null) throw new ErrorArmado("VALOR_IVA_PENDIENTE");

  const detalle = pedido.items.map((item) => {
    if (item.iva_porcentaje === null) throw new ErrorArmado("IVA_PENDIENTE");
    const iva = Number(item.iva_porcentaje);
    return {
      idReferencia: item.codigo_ribi,
      cantidad: item.cantidad,
      valor: incluyeIva
        ? item.precio_unitario_cop
        : Math.round((item.precio_unitario_cop / (1 + iva / 100)) * 100) / 100,
      iva,
    };
  });
  if (pedido.domicilio_cop > 0) {
    detalle.push({
      idReferencia: parametros.refDomicilio,
      cantidad: 1,
      valor: pedido.domicilio_cop,
      iva: 0,
    });
  }

  return {
    nit: pedido.numero_documento,
    idUsuario,
    idBodega: bodega,
    vendedor,
    idCentroCosto: centroCosto,
    observaciones: `WEB ${pedido.numero}`,
    detalle,
  };
}
