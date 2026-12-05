import { describe, expect, it } from "vitest";
import zonasReales from "../../../data/zonas-domicilio.json";
import { buscarZona, validarZonas } from "../domicilio/buscar-zona";
import { ErrorSinCobertura, parametrosCrearPedido } from "./parametros";
import { validarEntradaPedido } from "./validar-entrada";

// Lo que enviaría un navegador intentando atribuir el pedido a otra cuenta.
const cuerpo = {
  tipoDocumento: "CC",
  numeroDocumento: "123456",
  nombre: "Ana Pérez",
  email: "ana@ejemplo.co",
  telefono: "3001234567",
  metodoEntrega: "recoger_en_tienda",
  lineas: [{ codigo: "PSC001", cantidad: 1 }],
  autorizaDatos: true,
  turnstileToken: "token",
  claveIdempotencia: "3f2b8c1a-9d4e-4a7b-8c2d-1e5f6a7b8c9d",
  user_id: "00000000-0000-4000-8000-000000000bad",
  userId: "00000000-0000-4000-8000-000000000bad",
};

const zonas = validarZonas(zonasReales);
const cotizar = (lat: number, lng: number) => buscarZona(lat, lng, zonas);

function parametros(userId: string | null, extra: object = {}) {
  const r = validarEntradaPedido({ ...cuerpo, ...extra });
  if (!r.ok) throw new Error(r.campo);
  return parametrosCrearPedido(r.datos, userId, 150000, cotizar);
}

// Un domicilio en la tienda (zona base) que además intenta imponer zona y tarifa.
const domicilio = {
  metodoEntrega: "domicilio",
  direccion: "Calle 37C # 24-12",
  lat: 4.15284,
  lng: -73.629379,
  zona: "kirpas",
  tarifa_domicilio: 1,
  tarifa: 1,
};

describe("domicilio: la zona se recalcula en el servidor", () => {
  it("usa la zona y la tarifa de las coordenadas, no las del navegador", () => {
    expect(parametros(null, domicilio)).toMatchObject({
      zona: "base",
      tarifa_domicilio: 8000,
      latitud: 4.15284,
      longitud: -73.629379,
      ciudad: "Villavicencio",
    });
  });

  it("fuera de las zonas envía zona y tarifa en null", () => {
    expect(parametros(null, { ...domicilio, lat: 3.95, lng: -73.35 })).toMatchObject({
      zona: null,
      tarifa_domicilio: null,
    });
  });

  it("rechaza un punto sin cobertura", () => {
    expect(() => parametros(null, { ...domicilio, lat: 4.156, lng: -73.6305 })).toThrow(
      ErrorSinCobertura,
    );
  });
});

describe("user_id enviado desde el navegador", () => {
  it("la validación no lo conserva", () => {
    const r = validarEntradaPedido(cuerpo);
    expect(JSON.stringify(r)).not.toContain("000000000bad");
  });

  it("un invitado queda con user_id null", () => {
    expect(parametros(null).user_id).toBeNull();
    expect(JSON.stringify(parametros(null))).not.toContain("000000000bad");
  });

  it("con sesión se usa el usuario de la sesión", () => {
    const sesion = "11111111-1111-4111-8111-111111111111";
    expect(parametros(sesion).user_id).toBe(sesion);
    expect(JSON.stringify(parametros(sesion))).not.toContain("000000000bad");
  });
});
