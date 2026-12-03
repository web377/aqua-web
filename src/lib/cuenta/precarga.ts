// Datos de la cuenta que se ponen en el checkout. Solo llenan campos vacíos: lo
// que la persona ya escribió no se pisa.

import type { DatosCliente } from "./validar";

type CamposComprador = {
  tipoDocumento: string;
  numeroDocumento: string;
  nombre: string;
  email: string;
  telefono: string;
};

export function precargar<T extends CamposComprador>(
  valores: T,
  email: string,
  cliente: DatosCliente | null,
): T {
  return {
    ...valores,
    email: valores.email || email,
    nombre: valores.nombre || (cliente?.nombre ?? ""),
    telefono: valores.telefono || (cliente?.telefono ?? ""),
    // El tipo y el número van juntos.
    ...(cliente && !valores.numeroDocumento
      ? { tipoDocumento: cliente.tipoDocumento, numeroDocumento: cliente.numeroDocumento }
      : {}),
  };
}
