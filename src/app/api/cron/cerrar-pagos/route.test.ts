import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// vitest no resuelve el alias "@/": cada módulo importado con él se simula.
const m = vi.hoisted(() => ({
  sincronizarPagoMp: vi.fn(),
  programarEfectosPago: vi.fn(),
  cancelarOrder: vi.fn(),
  /** Filas por consulta: "estado:mp_estado". */
  filas: {} as Record<string, unknown[]>,
  /** Lo que devuelve la relectura de un pedido tras la primera sincronización. */
  relectura: { estado: "pendiente_pago", mp_estado: "creada" } as {
    estado: string;
    mp_estado: string | null;
  } | null,
  errorConsulta: false,
}));
vi.mock("@/lib/precios/cron", async () => await import("../../../../lib/precios/cron.ts"));
vi.mock("@/lib/pagos/mercadopago/config", () => ({
  pagosActivos: (env: Record<string, string | undefined>) => env.MP_PAGOS_ACTIVO === "true",
}));
vi.mock("@/lib/pagos/mercadopago/cliente", () => ({ cancelarOrder: m.cancelarOrder }));
vi.mock("@/lib/pagos/sincronizar", () => ({
  sincronizarPagoMp: m.sincronizarPagoMp,
  programarEfectosPago: m.programarEfectosPago,
}));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: () => ({
    from: () => {
      const filtros: { estado?: string; mp_estado?: string } = {};
      const consulta = {
        select: () => consulta,
        eq: (columna: string, valor: string) => {
          if (columna === "estado") filtros.estado = valor;
          if (columna === "mp_estado") filtros.mp_estado = valor;
          return consulta;
        },
        maybeSingle: async () => ({ data: m.relectura, error: null }),
        not: () => consulta,
        lt: () => consulta,
        order: () => consulta,
        limit: async () =>
          m.errorConsulta
            ? { data: null, error: { code: "XX000" } }
            : { data: m.filas[`${filtros.estado}:${filtros.mp_estado}`] ?? [], error: null },
      };
      return consulta;
    },
  }),
}));

import { GET } from "./route.ts";

const pedir = (autorizacion: string | null = "Bearer secreto") =>
  GET(
    new Request("https://tienda.test/api/cron/cerrar-pagos", {
      headers: autorizacion ? { authorization: autorizacion } : {},
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CRON_SECRET", "secreto");
  vi.stubEnv("MP_PAGOS_ACTIVO", "true");
  m.filas = {};
  m.relectura = { estado: "pendiente_pago", mp_estado: "creada" };
  m.errorConsulta = false;
  m.cancelarOrder.mockResolvedValue(undefined);
});

describe("GET /api/cron/cerrar-pagos", () => {
  it("sin el secreto o con uno incorrecto: 401", async () => {
    expect((await pedir(null)).status).toBe(401);
    expect((await pedir("Bearer otro")).status).toBe(401);
    expect(m.sincronizarPagoMp).not.toHaveBeenCalled();
  });

  it("con MP_PAGOS_ACTIVO en false responde omitido y no hace nada", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "false");
    m.filas = { "pendiente_pago:creada": [{ numero: "AQ-2026-000001", mp_order_id: "O1" }] };
    expect(await (await pedir()).json()).toEqual({ omitido: true });
    expect(m.sincronizarPagoMp).not.toHaveBeenCalled();
  });

  it("pedido vencido que resulta pagado: no cancela la order", async () => {
    m.filas = { "pendiente_pago:creada": [{ numero: "AQ-2026-000001", mp_order_id: "O1" }] };
    m.sincronizarPagoMp.mockResolvedValue({ ok: true, resultado: "pagado" });
    expect(await (await pedir()).json()).toEqual({
      revisados: 1,
      pagados: 1,
      cancelados: 0,
      reembolsados: 0,
      errores: 0,
    });
    expect(m.cancelarOrder).not.toHaveBeenCalled();
    expect(m.programarEfectosPago).toHaveBeenCalledWith("AQ-2026-000001", "pagado");
  });

  it("pedido vencido que sigue pendiente: anula la order y vuelve a sincronizar", async () => {
    m.filas = { "pendiente_pago:creada": [{ numero: "AQ-2026-000002", mp_order_id: "O2" }] };
    m.sincronizarPagoMp
      .mockResolvedValueOnce({ ok: true, resultado: "en_espera" })
      .mockResolvedValueOnce({ ok: true, resultado: "cancelado" });
    const r = await (await pedir()).json();
    expect(r).toEqual({ revisados: 1, pagados: 0, cancelados: 1, reembolsados: 0, errores: 0 });
    expect(m.cancelarOrder).toHaveBeenCalledWith("O2");
    expect(m.sincronizarPagoMp).toHaveBeenCalledTimes(2);
  });

  it("si Mercado Pago no deja anular la order, igual vuelve a sincronizar", async () => {
    m.filas = { "pendiente_pago:creada": [{ numero: "AQ-2026-000003", mp_order_id: "O3" }] };
    m.cancelarOrder.mockRejectedValue(new Error("ya vencida"));
    m.sincronizarPagoMp
      .mockResolvedValueOnce({ ok: true, resultado: "en_espera" })
      .mockResolvedValueOnce({ ok: true, resultado: "cancelado" });
    const r = await (await pedir()).json();
    expect(r.cancelados).toBe(1);
    expect(m.sincronizarPagoMp).toHaveBeenCalledTimes(2);
  });

  it("order 'creada' vencida que ya empezó a pagarse: no se anula", async () => {
    m.filas = { "pendiente_pago:creada": [{ numero: "AQ-2026-000007", mp_order_id: "O7" }] };
    m.sincronizarPagoMp.mockResolvedValue({ ok: true, resultado: "en_espera" });
    m.relectura = { estado: "pendiente_pago", mp_estado: "en_proceso" };
    await pedir();
    expect(m.cancelarOrder).not.toHaveBeenCalled();
    expect(m.sincronizarPagoMp).toHaveBeenCalledTimes(1);
  });

  it("pago en proceso: solo sincroniza y nunca anula la order", async () => {
    m.filas = {
      "pendiente_pago:en_proceso": [
        { numero: "AQ-2026-000008" },
        { numero: "AQ-2026-000009" },
      ],
    };
    m.sincronizarPagoMp
      .mockResolvedValueOnce({ ok: true, resultado: "en_espera" })
      .mockResolvedValueOnce({ ok: true, resultado: "pagado" });
    const r = await (await pedir()).json();
    expect(r).toEqual({ revisados: 2, pagados: 1, cancelados: 0, reembolsados: 0, errores: 0 });
    expect(m.cancelarOrder).not.toHaveBeenCalled();
    expect(m.sincronizarPagoMp).toHaveBeenCalledTimes(2);
    expect(m.programarEfectosPago).toHaveBeenCalledWith("AQ-2026-000009", "pagado");
  });

  it("reembolso pendiente: lo reintenta", async () => {
    m.filas = { "cancelado:aprobada": [{ numero: "AQ-2026-000004" }] };
    m.sincronizarPagoMp.mockResolvedValue({ ok: true, resultado: "reembolsado" });
    expect(await (await pedir()).json()).toEqual({
      revisados: 1,
      pagados: 0,
      cancelados: 0,
      reembolsados: 1,
      errores: 0,
    });
    expect(m.programarEfectosPago).toHaveBeenCalledWith("AQ-2026-000004", "reembolsado");
  });

  it("cuenta los errores y la respuesta solo lleva cifras", async () => {
    m.filas = {
      "pendiente_pago:creada": [{ numero: "AQ-2026-000005", mp_order_id: "O5" }],
      "pendiente_pago:en_proceso": [{ numero: "AQ-2026-000010" }],
      "cancelado:aprobada": [{ numero: "AQ-2026-000006" }],
    };
    m.sincronizarPagoMp.mockResolvedValue({ ok: false, resultado: null });
    const texto = JSON.stringify(await (await pedir()).json());
    expect(JSON.parse(texto)).toMatchObject({ revisados: 3, errores: 3 });
    expect(texto).not.toContain("AQ-2026");
    expect(texto).not.toContain("O5");
  });

  it("un fallo al leer los pedidos cuenta como error y no lanza", async () => {
    m.errorConsulta = true;
    const r = await (await pedir()).json();
    expect(r).toEqual({ revisados: 0, pagados: 0, cancelados: 0, reembolsados: 0, errores: 3 });
  });
});
