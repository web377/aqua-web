import "server-only";
import { timingSafeEqual } from "node:crypto";

/** "Authorization: Bearer CRON_SECRET". Sin secreto configurado no entra nadie. */
export function autorizadoCron(cabecera: string | null, secreto: string | undefined): boolean {
  if (!secreto || !cabecera) return false;
  const recibido = Buffer.from(cabecera);
  const esperado = Buffer.from(`Bearer ${secreto}`);
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}
