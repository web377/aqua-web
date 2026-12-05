// Mensaje que el comprador envía por WhatsApp al terminar el pedido. Función
// pura. Solo usa los campos que declara el tipo: nunca incluye nombre,
// documento, teléfono, correo ni dirección, aunque el objeto traiga más datos
// (el enlace de WhatsApp queda en el historial del navegador y del teléfono).
// Import relativo para poder probarlo con vitest.

import { formatCOP } from "../format";

export type DatosMensajeWhatsapp = {
  numero: string;
  totalCop: number;
  metodo: "recoger_en_tienda" | "domicilio" | "envio_otra_ciudad";
  ciudad?: string;
  departamento?: string;
  domicilioPorCoordinar?: boolean;
};

export function mensajeWhatsappPedido(datos: DatosMensajeWhatsapp): string {
  // Se leen uno a uno los campos permitidos, sin copiar el objeto completo.
  const { numero, totalCop, metodo, ciudad, departamento } = datos;
  const total = formatCOP(totalCop);

  if (metodo === "recoger_en_tienda") {
    return `Hola, hice el pedido ${numero} en la tienda en línea por ${total}. Lo recojo en la tienda. Quedo atento al link de pago.`;
  }

  if (metodo === "domicilio") {
    return datos.domicilioPorCoordinar
      ? `Hola, hice el pedido ${numero} en la tienda en línea por ${total} en productos, con domicilio en Villavicencio. Quedo atento para coordinar el domicilio y el link de pago.`
      : `Hola, hice el pedido ${numero} en la tienda en línea por ${total}, con domicilio en Villavicencio. Quedo atento al link de pago.`;
  }

  const destino = [ciudad, departamento].filter(Boolean).join(", ");
  return `Hola, hice el pedido ${numero} en la tienda en línea por ${total} en productos, con envío a ${destino || "otra ciudad"}. Quedo atento para coordinar el flete y el link de pago.`;
}
