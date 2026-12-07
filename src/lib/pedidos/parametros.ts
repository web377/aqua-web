// Parámetros de crear_pedido. Se arman campo por campo: nada de lo que llegue de
// más en el cuerpo (por ejemplo un user_id) pasa a la base.

import type { ResultadoZona } from "../domicilio/buscar-zona";
import type { DatosPedido } from "./validar-entrada";

/** El punto de entrega cae en una zona donde no se hace domicilio. */
export class ErrorSinCobertura extends Error {
  constructor() {
    super("sin_cobertura");
    this.name = "ErrorSinCobertura";
  }
}

export function parametrosCrearPedido(
  d: DatosPedido,
  /** El usuario de la sesión comprobada en el servidor; null si es invitado. */
  userId: string | null,
  domicilioGratisDesde: number,
  /** cotizarZona. Llega como parámetro para probarlo sin código de servidor. */
  cotizar: (lat: number, lng: number) => ResultadoZona,
) {
  const envio = d.entrega.metodo === "recoger_en_tienda" ? null : d.entrega;
  // La zona y la tarifa salen solo de las coordenadas, nunca del navegador.
  const punto = d.entrega.metodo === "domicilio" ? d.entrega : null;
  const zona = punto ? cotizar(punto.lat, punto.lng) : null;
  if (zona?.estado === "sin_cobertura") throw new ErrorSinCobertura();
  return {
    user_id: userId,
    clave_idempotencia: d.claveIdempotencia,
    tipo_documento: d.tipoDocumento,
    numero_documento: d.numeroDocumento,
    regimen: d.regimen,
    nombre: d.nombre,
    email: d.email,
    telefono: d.telefono,
    metodo_entrega: d.entrega.metodo,
    departamento: envio?.departamento ?? null,
    ciudad: envio?.ciudad ?? null,
    id_departamento_ribi: envio?.departamentoId ?? null,
    id_ciudad_ribi: envio?.ciudadId ?? null,
    direccion: envio?.direccion ?? null,
    indicaciones: envio?.indicaciones ?? null,
    // Fuera de las zonas no hay zona ni tarifa: se coordina por WhatsApp.
    zona: zona?.estado === "con_tarifa" ? zona.zonaId : null,
    latitud: punto?.lat ?? null,
    longitud: punto?.lng ?? null,
    lineas: d.lineas,
    tarifa_domicilio: zona?.estado === "con_tarifa" ? zona.tarifa : null,
    domicilio_gratis_desde: domicilioGratisDesde,
  };
}
