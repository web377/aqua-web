// Convierte la respuesta de una order de Mercado Pago (Checkout Pro, API de
// Orders) en el estado que entiende actualizar_pago_mp. Función pura: sin SDK
// ni variables de entorno.
//
// Valores tomados de la referencia de Orders (create-order y la página de
// estados de la order) y de los tipos del SDK mercadopago 3.7.0:
//   order.status: created, processing, action_required, processed, failed,
//     canceled, expired, refunded, charged_back.
//   order.status_detail: accredited, partially_refunded, waiting_capture,
//     waiting_payment, pending_review_manual, in_process, expired, ...
//   payment.status / status_detail: processed/accredited, expired/expired, ...

export type EstadoMp =
  | "creada"
  | "en_proceso"
  | "aprobada"
  | "rechazada"
  | "vencida"
  | "cancelada"
  | "reembolsada"
  | "reembolso_parcial";

/** Solo los campos de la respuesta que se usan; todos opcionales a propósito. */
export type RespuestaOrder = {
  status?: string;
  status_detail?: string;
  total_paid_amount?: string;
  transactions?: {
    payments?: {
      status?: string;
      status_detail?: string;
      paid_amount?: string;
    }[];
  };
};

export type ResultadoOrder = {
  estado: EstadoMp;
  /**
   * Monto pagado en pesos enteros. Null si no hay pago acreditado o si el monto
   * trae decimales: actualizar_pago_mp trata el null como monto distinto y
   * manda a reembolsar, en vez de redondear un cobro que no cuadra.
   */
  montoCop: number | null;
};

// "cancelled" aparece en un comentario de los tipos del SDK; la referencia usa "canceled".
const CANCELADA = new Set(["canceled", "cancelled"]);

/** "5000" o "5000.00" → 5000; con centavos distintos de cero o ilegible → null. */
export function aPesosEnteros(valor: string | undefined): number | null {
  if (valor === undefined || !/^\d+(\.\d+)?$/.test(valor.trim())) return null;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) ? numero : null;
}

function montoPagado(orden: RespuestaOrder, acreditados: NonNullable<RespuestaOrder["transactions"]>["payments"]) {
  // Primero el total pagado de la order; si falta, la suma de los pagos acreditados.
  if (orden.total_paid_amount !== undefined) return aPesosEnteros(orden.total_paid_amount);
  const montos = (acreditados ?? []).map((p) => aPesosEnteros(p.paid_amount));
  if (montos.length === 0 || montos.some((m) => m === null)) return null;
  return (montos as number[]).reduce((suma, m) => suma + m, 0);
}

export function estadoDeOrder(orden: RespuestaOrder): ResultadoOrder {
  const status = orden.status;
  const detalle = orden.status_detail;
  const pagos = orden.transactions?.payments ?? [];

  if (status === "processed" && detalle === "accredited") {
    // Aprobada solo con un pago acreditado y un monto pagado entero: ante la
    // duda queda en espera (creada), nunca aprobada.
    const acreditados = pagos.filter((p) => p.status === "processed" && p.status_detail === "accredited");
    if (acreditados.length > 0) {
      const monto = montoPagado(orden, acreditados);
      if (monto !== null && monto > 0) return { estado: "aprobada", montoCop: monto };
      // Acreditado pero con un monto que no cuadra: se informa para que se reembolse.
      if (orden.total_paid_amount !== undefined) return { estado: "aprobada", montoCop: null };
    }
    return { estado: "creada", montoCop: null };
  }

  // Devolución parcial de un pago ya acreditado: el pedido sigue siendo válido.
  if (status === "processed" && detalle === "partially_refunded") {
    return { estado: "reembolso_parcial", montoCop: null };
  }

  if (status === "processing") return { estado: "en_proceso", montoCop: null };
  // Pago fuera de línea pendiente (efectivo, transferencia): tarda más en acreditarse.
  if (status === "action_required" && detalle === "waiting_payment") {
    return { estado: "en_proceso", montoCop: null };
  }

  if (status === "failed") {
    // La referencia da la expiración como cancelación o falla con detalle "expired".
    return { estado: detalle === "expired" ? "vencida" : "rechazada", montoCop: null };
  }
  if (status === "expired") return { estado: "vencida", montoCop: null };
  if (status !== undefined && CANCELADA.has(status)) {
    const expiro = detalle === "expired" || pagos.some((p) => p.status === "expired");
    return { estado: expiro ? "vencida" : "cancelada", montoCop: null };
  }
  if (status === "refunded") return { estado: "reembolsada", montoCop: null };

  // created, action_required sin más datos, charged_back, 
  // cualquier valor desconocido: en espera. Nunca aprobado ni error.
  return { estado: "creada", montoCop: null };
}
