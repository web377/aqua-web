import "server-only";
// Verifica la firma de las notificaciones (webhooks) de Mercado Pago con el
// validador del SDK. Nunca lanza ni registra el secreto.

import { InvalidWebhookSignatureError, SignatureFailureReason, WebhookSignatureValidator } from "mercadopago";
import { leerConfigMercadoPago } from "./config.ts";

export type ResultadoFirma =
  | { valida: true }
  | { valida: false; motivo: SignatureFailureReason | "CONFIGURACION" };

export function verificarFirmaWebhook(datos: {
  xSignature: string | null | undefined;
  xRequestId: string | null | undefined;
  dataId: string | null | undefined;
}): ResultadoFirma {
  try {
    const { webhookSecret } = leerConfigMercadoPago(process.env);
    // Sin toleranceSeconds a propósito: la protección contra reenvíos no depende
    // del timestamp, porque cada aviso solo dispara una consulta de la order a
    // Mercado Pago y actualizar_pago_mp es idempotente.
    WebhookSignatureValidator.validate({
      ...datos,
      secret: webhookSecret,
      supportedVersions: ["v1"],
    });
    return { valida: true };
  } catch (error) {
    if (error instanceof InvalidWebhookSignatureError) {
      return { valida: false, motivo: error.reason };
    }
    // Sin configuración no se puede verificar: se rechaza, sin detalles.
    return { valida: false, motivo: "CONFIGURACION" };
  }
}
