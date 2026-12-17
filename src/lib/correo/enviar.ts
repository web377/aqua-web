import "server-only";
// Envío por SMTP de Google Workspace. Nunca lanza: un correo que no sale no
// puede hacer fallar la operación que lo originó.

import nodemailer from "nodemailer";
import type { Correo } from "./plantillas";
import { business } from "@content/business";

export type TipoCorreo =
  | "pedido_creado_cliente"
  | "pedido_creado_aviso"
  | "reembolso_aviso"
  | "pago_confirmado"
  | "pedido_enviado"
  | "pqr_acuse"
  | "pqr_aviso"
  | "pqr_respuesta"
  | "alerta_sincronizacion"
  | "alerta_pedido_ribi";

/**
 * Solo el tipo y el número: el error de SMTP suele traer direcciones, así que no
 * se registra.
 */
export function registrarFalloCorreo(tipo: TipoCorreo, numero: string): void {
  console.error("correo: no se envió", tipo, numero);
}

export async function enviarCorreo(
  tipo: TipoCorreo,
  numero: string,
  para: string | undefined,
  correo: Correo,
): Promise<boolean> {
  try {
    const usuario = process.env.SMTP_USER;
    const clave = process.env.SMTP_PASSWORD;
    if (!usuario || !clave || !para) {
      registrarFalloCorreo(tipo, numero);
      return false;
    }
    const transporte = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: usuario, pass: clave },
      // Sin límite, un servidor que no responde dejaría la función abierta.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transporte.sendMail({
      from: { name: business.tradeName, address: usuario },
      // Como objeto, el valor cuenta como una sola dirección aunque traiga comas.
      to: { name: "", address: para },
      subject: correo.asunto,
      html: correo.html,
      text: correo.texto,
    });
    return true;
  } catch {
    registrarFalloCorreo(tipo, numero);
    return false;
  }
}
