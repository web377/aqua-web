import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
// vitest no resuelve el alias "@/": cada módulo importado con él se simula.
const m = vi.hoisted(() => ({
  despues: [] as (() => unknown)[],
  correoDeEstadoPedido: vi.fn(async () => {}),
  correoAvisoPedidoAqua: vi.fn(async () => {}),
  correoAvisoReembolso: vi.fn(async () => {}),
  enviarPagadoARibi: vi.fn(async () => {}),
  rpc: vi.fn(),
  consultarOrder: vi.fn(),
  reembolsarOrder: vi.fn(),
}));
const { despues, correoDeEstadoPedido, correoAvisoPedidoAqua, enviarPagadoARibi, rpc } = m;
const { consultarOrder, reembolsarOrder } = m;
vi.mock("next/server", () => ({ after: (fn: () => unknown) => m.despues.push(fn) }));
vi.mock("@/lib/correo/eventos", () => ({
  correoDeEstadoPedido: m.correoDeEstadoPedido,
  correoAvisoPedidoAqua: m.correoAvisoPedidoAqua,
  correoAvisoReembolso: m.correoAvisoReembolso,
}));
vi.mock("@/lib/ribi/envio-pedido", () => ({ enviarPagadoARibi: m.enviarPagadoARibi }));

// Base de datos simulada: una fila de pedido y la función rpc.
let pedido: { mp_order_id: string | null } | null = { mp_order_id: "ORD1" };
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: pedido, error: null }) }) }),
    }),
    rpc: m.rpc,
  }),
}));

vi.mock("./mercadopago/cliente", () => ({
  consultarOrder: m.consultarOrder,
  reembolsarOrder: m.reembolsarOrder,
  ErrorMercadoPago: class extends Error {
    code = "MP_RED";
  },
}));

import { programarEfectosPago, sincronizarPagoMp } from "./sincronizar.ts";

const order = (estado: string, montoCop: number | null = null, numero = "AQ-2026-000001") => ({
  orderId: "ORD1",
  numero,
  estado,
  montoCop,
});
const rpcDevuelve = (...valores: string[]) => {
  for (const v of valores) rpc.mockResolvedValueOnce({ data: v, error: null });
};

beforeEach(() => {
  vi.clearAllMocks();
  despues.length = 0;
  pedido = { mp_order_id: "ORD1" };
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("sincronizarPagoMp", () => {
  it("pagado: manda a la RPC el estado y el monto de Mercado Pago", async () => {
    consultarOrder.mockResolvedValue(order("aprobada", 125000));
    rpcDevuelve("pagado");
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: true, resultado: "pagado" });
    expect(rpc).toHaveBeenCalledWith("actualizar_pago_mp", {
      p_numero: "AQ-2026-000001",
      p_mp_order_id: "ORD1",
      p_mp_estado: "aprobada",
      p_monto_cop: 125000,
    });
    expect(reembolsarOrder).not.toHaveBeenCalled();
  });

  it("en espera", async () => {
    consultarOrder.mockResolvedValue(order("en_proceso"));
    rpcDevuelve("en_espera");
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: true, resultado: "en_espera" });
  });

  it("cancelado", async () => {
    consultarOrder.mockResolvedValue(order("rechazada"));
    rpcDevuelve("cancelado");
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: true, resultado: "cancelado" });
    expect(rpc.mock.calls[0][1].p_mp_estado).toBe("rechazada");
  });

  it("sin order de Mercado Pago devuelve null y no consulta", async () => {
    pedido = { mp_order_id: null };
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: true, resultado: null });
    expect(consultarOrder).not.toHaveBeenCalled();
  });

  it("reembolsar_tarde: reembolsa y registra 'reembolsada'", async () => {
    consultarOrder.mockResolvedValue(order("aprobada", 5000));
    reembolsarOrder.mockResolvedValue(undefined);
    rpcDevuelve("reembolsar_tarde", "reembolsado");
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: true, resultado: "reembolsado" });
    expect(reembolsarOrder).toHaveBeenCalledWith("ORD1");
    expect(rpc.mock.calls[1][1]).toMatchObject({ p_mp_estado: "reembolsada", p_monto_cop: null });
  });

  it("reembolsar_monto también reembolsa", async () => {
    consultarOrder.mockResolvedValue(order("aprobada", 999));
    reembolsarOrder.mockResolvedValue(undefined);
    rpcDevuelve("reembolsar_monto", "reembolsado");
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: true, resultado: "reembolsado" });
  });

  it("reembolso fallido: no lanza, ok es false y no registra 'reembolsada'", async () => {
    consultarOrder.mockResolvedValue(order("aprobada", 5000));
    reembolsarOrder.mockRejectedValue(new Error("falló"));
    rpcDevuelve("reembolsar_tarde");
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: false, resultado: "reembolsar_tarde" });
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("external_reference distinto: no llama a la RPC y registra solo el número", async () => {
    consultarOrder.mockResolvedValue(order("aprobada", 5000, "AQ-2026-000999"));
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: true, resultado: null });
    expect(rpc).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(
      "pagos: la order no corresponde al pedido",
      "AQ-2026-000001",
    );
  });

  it("nunca lanza: un error de Mercado Pago o de la RPC devuelve ok false", async () => {
    consultarOrder.mockRejectedValue(new Error("red"));
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: false, resultado: null });
    consultarOrder.mockResolvedValue(order("aprobada", 5000));
    rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "TRANSICION_INVALIDA" } });
    expect(await sincronizarPagoMp("AQ-2026-000001")).toEqual({ ok: false, resultado: null });
  });
});

describe("programarEfectosPago", () => {
  it("pagado: correo al cliente, aviso a Aqua y envío a Ribi, después de responder", async () => {
    programarEfectosPago("AQ-2026-000001", "pagado");
    expect(correoDeEstadoPedido).not.toHaveBeenCalled();
    await despues[0]();
    expect(correoDeEstadoPedido).toHaveBeenCalledWith("AQ-2026-000001", "pagado", null);
    expect(correoAvisoPedidoAqua).toHaveBeenCalledWith("AQ-2026-000001");
    expect(enviarPagadoARibi).toHaveBeenCalledWith("AQ-2026-000001");
  });

  it("reembolsado: avisa a Aqua por correo, después de responder", async () => {
    programarEfectosPago("AQ-2026-000001", "reembolsado");
    expect(m.correoAvisoReembolso).not.toHaveBeenCalled();
    await despues[0]();
    expect(m.correoAvisoReembolso).toHaveBeenCalledWith("AQ-2026-000001");
    expect(correoDeEstadoPedido).not.toHaveBeenCalled();
  });

  it("los demás resultados no programan nada", () => {
    for (const r of ["en_espera", "cancelado", "sin_cambios", "reembolsar_tarde", null] as const) {
      programarEfectosPago("AQ-2026-000001", r);
    }
    expect(despues).toHaveLength(0);
  });
});
