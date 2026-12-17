import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// vitest no resuelve el alias "@/": cada módulo importado con él se simula.
const m = vi.hoisted(() => ({
  verificarFirmaWebhook: vi.fn(),
  sincronizarPagoMp: vi.fn(),
  programarEfectosPago: vi.fn(),
  pedido: { numero: "AQ-2026-000001" } as { numero: string } | null,
  errorBd: false,
  consultaId: [] as string[][],
}));
vi.mock("@/lib/pagos/mercadopago/firma", () => ({
  verificarFirmaWebhook: m.verificarFirmaWebhook,
}));
vi.mock("@/lib/pagos/sincronizar", () => ({
  sincronizarPagoMp: m.sincronizarPagoMp,
  programarEfectosPago: m.programarEfectosPago,
}));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: () => ({
    from: () => ({
      select: () => ({
        in: (_columna: string, ids: string[]) => {
          m.consultaId.push(ids);
          return {
            limit: () => ({
              maybeSingle: async () =>
                m.errorBd
                  ? { data: null, error: { code: "XX000", message: "datos@personales.test" } }
                  : { data: m.pedido, error: null },
            }),
          };
        },
      }),
    }),
  }),
}));

import { POST } from "./route.ts";

const pedir = (query: string, cuerpo?: object, cabeceras: Record<string, string> = {}) =>
  POST(
    new Request(`https://tienda.test/api/pagos/mercadopago?${query}`, {
      method: "POST",
      headers: { "x-signature": "ts=1,v1=abc", "x-request-id": "req-1", ...cabeceras },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  m.pedido = { numero: "AQ-2026-000001" };
  m.errorBd = false;
  m.consultaId.length = 0;
  m.verificarFirmaWebhook.mockReturnValue({ valida: true });
  m.sincronizarPagoMp.mockResolvedValue({ ok: true, resultado: "pagado" });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/pagos/mercadopago", () => {
  it("firma inválida: 401, sin tocar nada, y el log solo lleva el motivo y el id de la solicitud", async () => {
    m.verificarFirmaWebhook.mockReturnValue({ valida: false, motivo: "SignatureMismatch" });
    const r = await pedir("data.id=ORD1&type=order", undefined, {
      "x-signature": "ts=1,v1=secreta",
    });
    expect(r.status).toBe(401);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(m.sincronizarPagoMp).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(
      "pagos/webhook: firma inválida",
      "SignatureMismatch",
      "req-1",
    );
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("secreta");
  });

  it("verifica con los encabezados y el data.id de la URL", async () => {
    await pedir("data.id=ORD1&type=order");
    expect(m.verificarFirmaWebhook).toHaveBeenCalledWith({
      xSignature: "ts=1,v1=abc",
      xRequestId: "req-1",
      dataId: "ORD1",
    });
  });

  it("type ajeno a las orders: 200 ignorado", async () => {
    const r = await pedir("data.id=123&type=payment");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ignorado: true });
    expect(m.sincronizarPagoMp).not.toHaveBeenCalled();
  });

  it("order desconocida: 200 y no sincroniza", async () => {
    m.pedido = null;
    const r = await pedir("data.id=ORDX&type=order");
    expect(r.status).toBe(200);
    expect(m.sincronizarPagoMp).not.toHaveBeenCalled();
    expect(console.info).toHaveBeenCalledWith("pagos/webhook: order desconocida", "ORDX");
  });

  it("busca la order tal cual y en mayúsculas", async () => {
    await pedir("data.id=ord01abc&type=order");
    expect(m.consultaId[0]).toEqual(["ord01abc", "ORD01ABC"]);
  });

  it("sincronizar ok: 200, sincroniza el pedido y programa los efectos", async () => {
    const r = await pedir("data.id=ORD1&type=order");
    expect(r.status).toBe(200);
    expect(m.sincronizarPagoMp).toHaveBeenCalledWith("AQ-2026-000001");
    expect(m.programarEfectosPago).toHaveBeenCalledWith("AQ-2026-000001", "pagado");
  });

  it("fallo de sincronizar: 500 para que Mercado Pago reintente", async () => {
    m.sincronizarPagoMp.mockResolvedValue({ ok: false, resultado: null });
    expect((await pedir("data.id=ORD1&type=order")).status).toBe(500);
  });

  it("fallo de la base al buscar el pedido: 500 sin registrar el error", async () => {
    m.errorBd = true;
    expect((await pedir("data.id=ORD1&type=order")).status).toBe(500);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("personales");
  });

  it("sin data.id ni type en la URL los toma del cuerpo JSON", async () => {
    const r = await pedir("", { type: "order", action: "order.processed", data: { id: "ORD7" } });
    expect(r.status).toBe(200);
    expect(m.verificarFirmaWebhook.mock.calls[0][0].dataId).toBe("ORD7");
    expect(m.sincronizarPagoMp).toHaveBeenCalled();
  });

  it("un cuerpo de más de 16 KB no se usa", async () => {
    const grande = { type: "order", data: { id: "ORD7" }, relleno: "x".repeat(17 * 1024) };
    await pedir("", grande);
    expect(m.verificarFirmaWebhook.mock.calls[0][0].dataId).toBeUndefined();
  });

  it("un id con formato raro se ignora", async () => {
    const r = await pedir("data.id=" + encodeURIComponent("ORD1'; drop table") + "&type=order");
    expect(r.status).toBe(200);
    expect(m.sincronizarPagoMp).not.toHaveBeenCalled();
  });
});
