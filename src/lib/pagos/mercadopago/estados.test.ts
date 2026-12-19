import { describe, expect, it } from "vitest";
import { aPesosEnteros, estadoDeOrder } from "./estados.ts";

const pago = (status: string, status_detail: string, paid_amount?: string) => ({
  status,
  status_detail,
  paid_amount,
});

describe("estadoDeOrder", () => {
  it("aprobada: order procesada y pago acreditado, con el monto pagado", () => {
    expect(
      estadoDeOrder({
        status: "processed",
        status_detail: "accredited",
        total_paid_amount: "125000.00",
        transactions: { payments: [pago("processed", "accredited", "125000.00")] },
      }),
    ).toEqual({ estado: "aprobada", montoCop: 125000 });
  });

  it("aprobada sin total pagado: suma los pagos acreditados", () => {
    expect(
      estadoDeOrder({
        status: "processed",
        status_detail: "accredited",
        transactions: { payments: [pago("processed", "accredited", "5000")] },
      }),
    ).toEqual({ estado: "aprobada", montoCop: 5000 });
  });

  it("procesada pero sin pago acreditado no es aprobada", () => {
    expect(estadoDeOrder({ status: "processed", status_detail: "accredited" }).estado).toBe("creada");
    expect(
      estadoDeOrder({
        status: "processed",
        status_detail: "accredited",
        total_paid_amount: "5000",
        transactions: { payments: [pago("processing", "in_process")] },
      }).estado,
    ).toBe("creada");
  });

  it("procesada con reembolso parcial: reembolso_parcial, sin monto", () => {
    expect(estadoDeOrder({ status: "processed", status_detail: "partially_refunded" })).toEqual({
      estado: "reembolso_parcial",
      montoCop: null,
    });
  });

  it("procesada con otro detalle desconocido queda en espera", () => {
    expect(estadoDeOrder({ status: "processed", status_detail: "otro" }).estado).toBe("creada");
  });

  it("en proceso: revisión manual y pago fuera de línea pendiente", () => {
    expect(estadoDeOrder({ status: "processing", status_detail: "pending_review_manual" }).estado).toBe(
      "en_proceso",
    );
    expect(estadoDeOrder({ status: "action_required", status_detail: "waiting_payment" }).estado).toBe(
      "en_proceso",
    );
  });

  it("rechazada: order fallida", () => {
    expect(estadoDeOrder({ status: "failed", status_detail: "rejected_by_issuer" })).toEqual({
      estado: "rechazada",
      montoCop: null,
    });
  });

  it("vencida: expired, o cancelada/fallida con detalle expired", () => {
    expect(estadoDeOrder({ status: "expired" }).estado).toBe("vencida");
    expect(estadoDeOrder({ status: "canceled", status_detail: "expired" }).estado).toBe("vencida");
    expect(estadoDeOrder({ status: "failed", status_detail: "expired" }).estado).toBe("vencida");
    expect(
      estadoDeOrder({
        status: "canceled",
        transactions: { payments: [pago("expired", "expired")] },
      }).estado,
    ).toBe("vencida");
  });

  it("cancelada", () => {
    expect(estadoDeOrder({ status: "canceled", status_detail: "canceled" }).estado).toBe("cancelada");
    expect(estadoDeOrder({ status: "cancelled" }).estado).toBe("cancelada");
  });

  it("reembolsada", () => {
    expect(estadoDeOrder({ status: "refunded", status_detail: "refunded" }).estado).toBe("reembolsada");
  });

  it("un status desconocido o ausente queda en espera: ni aprobado ni error", () => {
    expect(estadoDeOrder({ status: "algo_nuevo" })).toEqual({ estado: "creada", montoCop: null });
    expect(estadoDeOrder({})).toEqual({ estado: "creada", montoCop: null });
    expect(estadoDeOrder({ status: "created", status_detail: "created" }).estado).toBe("creada");
    expect(estadoDeOrder({ status: "charged_back" }).estado).toBe("creada");
  });

  it("monto con decimales: no se redondea, queda en null para que se reembolse", () => {
    expect(
      estadoDeOrder({
        status: "processed",
        status_detail: "accredited",
        total_paid_amount: "4999.50",
        transactions: { payments: [pago("processed", "accredited", "4999.50")] },
      }),
    ).toEqual({ estado: "aprobada", montoCop: null });
  });
});

describe("aPesosEnteros", () => {
  it("acepta enteros y centavos en cero; rechaza el resto", () => {
    expect(aPesosEnteros("5000")).toBe(5000);
    expect(aPesosEnteros("5000.00")).toBe(5000);
    expect(aPesosEnteros("5000.01")).toBeNull();
    expect(aPesosEnteros("-5")).toBeNull();
    expect(aPesosEnteros("abc")).toBeNull();
    expect(aPesosEnteros(undefined)).toBeNull();
  });
});
