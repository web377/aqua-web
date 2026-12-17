// Lo único que ve el comprador del estado de su pago. Sin datos personales,
// montos ni ids.

export type EstadoPublicoPago = "verificando" | "aprobado" | "rechazado" | "no_completado";

export function estadoPublicoDePago(
  estado: string,
  canceladoMotivo: string | null,
): EstadoPublicoPago {
  if (estado === "pendiente_pago") return "verificando";
  if (estado === "pagado" || estado === "enviado" || estado === "entregado") return "aprobado";
  if (
    estado === "cancelado" &&
    (canceladoMotivo === "pago_rechazado" || canceladoMotivo === "pago_monto_invalido")
  ) {
    return "rechazado";
  }
  // Cualquier otro cancelado, vencido, o un estado que no se conoce: no se completó.
  return "no_completado";
}
