// Parámetros de crear_pedido. Se arman campo por campo: nada de lo que llegue de
// más en el cuerpo (por ejemplo un user_id) pasa a la base.

import type { DatosPedido } from "./validar-entrada";

export function parametrosCrearPedido(
  d: DatosPedido,
  /** El usuario de la sesión comprobada en el servidor; null si es invitado. */
  userId: string | null,
  domicilioGratisDesde: number,
) {
  const envio = d.entrega.metodo === "envio_otra_ciudad" ? d.entrega : null;
  return {
    user_id: userId,
    clave_idempotencia: d.claveIdempotencia,
    tipo_documento: d.tipoDocumento,
    numero_documento: d.numeroDocumento,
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
    zona: null,
    lineas: d.lineas,
    // El domicilio por zona se conecta con el mapa; por ahora no aplica.
    tarifa_domicilio: null,
    domicilio_gratis_desde: domicilioGratisDesde,
  };
}
