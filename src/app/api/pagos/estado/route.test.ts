import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// vitest no resuelve el alias "@/": cada módulo importado con él se simula.
const m = vi.hoisted(() => ({
  sincronizarPagoMp: vi.fn(),
  programarEfectosPago: vi.fn(),
  fila: null as Record<string, unknown> | null,
}));
const { sincronizarPagoMp, programarEfectosPago } = m;
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: m.fila, error: null }) }) }),
    }),
  }),
}));
vi.mock("@/lib/pagos/sincronizar", () => ({
  sincronizarPagoMp: m.sincronizarPagoMp,
  programarEfectosPago: m.programarEfectosPago,
}));
vi.mock("@/lib/admin/estado-pedido", () => ({
  esNumeroDePedido: (n: string) => /^AQ-\d{4}-\d{6}$/.test(n),
}));
vi.mock("@/lib/pagos/estado-publico", async () => await import("../../../../lib/pagos/estado-publico.ts"));

import { estadoPublicoDePago } from "../../../../lib/pagos/estado-publico.ts";
import { GET } from "./route.ts";

const CLAVE = "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
const pedir = (query: string) => GET(new Request(`https://tienda.test/api/pagos/estado?${query}`));
const pedido = (extra: Record<string, unknown> = {}) => ({
  estado: "pendiente_pago",
  mp_order_id: "ORD1",
  cancelado_motivo: null,
  clave_idempotencia: CLAVE,
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.fila = pedido();
});

describe("GET /api/pagos/estado", () => {
  it("clave incorrecta: 404 genérico y sin sincronizar", async () => {
    const r = await pedir("pedido=AQ-2026-000001&c=00000000-0000-4000-8000-000000000000");
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: "no_encontrado" });
    expect(sincronizarPagoMp).not.toHaveBeenCalled();
  });

  it("formato inválido o pedido inexistente: el mismo 404", async () => {
    expect((await pedir("pedido=malo&c=" + CLAVE)).status).toBe(404);
    expect((await pedir("pedido=AQ-2026-000001&c=corta")).status).toBe(404);
    expect((await pedir("")).status).toBe(404);
    m.fila = null;
    expect((await pedir(`pedido=AQ-2026-000001&c=${CLAVE}`)).status).toBe(404);
  });

  it("pendiente con order: sincroniza, programa los efectos y responde solo { estado }", async () => {
    let i = 0;
    // Al sincronizar, el pedido pasa a pagado; la respuesta se arma con la lectura nueva.
    sincronizarPagoMp.mockImplementation(async () => {
      m.fila = pedido({ estado: "pagado" });
      i++;
      return { ok: true, resultado: "pagado" };
    });
    const r = await pedir(`pedido=aq-2026-000001&c=${CLAVE.toUpperCase()}`);
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(await r.json()).toEqual({ estado: "aprobado" });
    expect(i).toBe(1);
    expect(sincronizarPagoMp).toHaveBeenCalledWith("AQ-2026-000001");
    expect(programarEfectosPago).toHaveBeenCalledWith("AQ-2026-000001", "pagado");
  });

  it("un pedido ya pagado no vuelve a sincronizar", async () => {
    m.fila = pedido({ estado: "enviado" });
    const r = await pedir(`pedido=AQ-2026-000001&c=${CLAVE}`);
    expect(await r.json()).toEqual({ estado: "aprobado" });
    expect(sincronizarPagoMp).not.toHaveBeenCalled();
  });
});

describe("estadoPublicoDePago", () => {
  it("convierte a los cuatro estados públicos", () => {
    expect(estadoPublicoDePago("pendiente_pago", null)).toBe("verificando");
    for (const e of ["pagado", "enviado", "entregado"]) {
      expect(estadoPublicoDePago(e, null)).toBe("aprobado");
    }
    expect(estadoPublicoDePago("cancelado", "pago_rechazado")).toBe("rechazado");
    expect(estadoPublicoDePago("cancelado", "pago_monto_invalido")).toBe("rechazado");
    expect(estadoPublicoDePago("cancelado", "pago_no_completado")).toBe("no_completado");
    expect(estadoPublicoDePago("cancelado", "pago_sin_confirmar")).toBe("no_completado");
    expect(estadoPublicoDePago("cancelado", null)).toBe("no_completado");
    expect(estadoPublicoDePago("vencido", null)).toBe("no_completado");
  });
});
