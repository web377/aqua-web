import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// vitest no resuelve los alias "@/" ni "@content": cada módulo se simula.
const m = vi.hoisted(() => ({
  despues: [] as (() => unknown)[],
  rpc: vi.fn(),
  correosPedidoCreado: vi.fn(async () => {}),
  crearOrder: vi.fn(),
  cancelarOrder: vi.fn(async () => {}),
  /** Subtotal que calcula el servidor para revisar el mínimo de pago en línea. */
  subtotalServidor: 90000,
  metodo: "domicilio" as string,
  nuevo: true,
  /** Fila que devuelve la lectura del pedido repetido. */
  pedido: { estado: "pendiente_pago", vence_en: "2999-01-01T00:00:00Z", mp_estado: "creada" } as {
    estado: string;
    vence_en: string;
    mp_estado: string | null;
  } | null,
}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => m.despues.push(fn) }));
vi.mock("@content/business", () => ({
  business: { domicilioGratisDesde: 100000, pagoEnLineaMinimo: 15000 },
}));
vi.mock("@/lib/catalogo/obtener-catalogo", () => ({
  obtenerCatalogo: async () => ({ productos: [] }),
}));
vi.mock("@/lib/carrito/validar", () => ({
  validarCarrito: () => ({ subtotalCop: m.subtotalServidor }),
}));
vi.mock("@/lib/correo/eventos", () => ({ correosPedidoCreado: m.correosPedidoCreado }));
vi.mock("@/lib/cuenta/acceso", () => ({ idDeSesion: async () => null }));
vi.mock("@/lib/domicilio/zonas", () => ({ cotizarZona: () => null }));
vi.mock("@/lib/pedidos/parametros", () => ({
  ErrorSinCobertura: class extends Error {},
  parametrosCrearPedido: () => ({ simulado: true }),
}));
vi.mock("@/lib/pedidos/turnstile", () => ({ verificarTurnstile: async () => true }));
vi.mock("@/lib/pedidos/validar-entrada", () => ({
  validarEntradaPedido: () => ({
    ok: true,
    datos: {
      email: "cliente@correo.test",
      turnstileToken: "t",
      claveIdempotencia: "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f",
      entrega: { metodo: m.metodo },
    },
  }),
}));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: () => ({
    // Conteo de pedidos recientes: siempre por debajo del límite.
    from: () => ({
      select: () => ({
        ilike: () => ({ gte: async () => ({ count: 0, error: null }) }),
        eq: () => ({ maybeSingle: async () => ({ data: m.pedido, error: null }) }),
      }),
    }),
    rpc: m.rpc,
  }),
}));
vi.mock("@/lib/pagos/mercadopago/cliente", () => ({
  crearOrder: m.crearOrder,
  cancelarOrder: m.cancelarOrder,
}));
vi.mock("@/lib/pagos/mercadopago/config", () => ({
  pagosActivos: (env: Record<string, string | undefined>) => env.MP_PAGOS_ACTIVO === "true",
}));

import { POST } from "./route.ts";

const CLAVE = "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
const pedir = () =>
  POST(new Request("https://tienda.test/api/pedidos", { method: "POST", body: "{}" }));

function rpcs(registrar: { error: unknown } = { error: null }) {
  m.rpc.mockImplementation(async (nombre: string) => {
    if (nombre === "crear_pedido") {
      return {
        data: {
          numero: "AQ-2026-000001",
          subtotal_cop: 90000,
          domicilio_cop: 5000,
          total_cop: 95000,
          nuevo: m.nuevo,
        },
        error: null,
      };
    }
    if (nombre === "registrar_order_mp") return registrar;
    return { data: "cancelado", error: null };
  });
}
const llamadas = (nombre: string) => m.rpc.mock.calls.filter(([n]) => n === nombre);

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  m.despues.length = 0;
  m.metodo = "domicilio";
  m.nuevo = true;
  m.subtotalServidor = 90000;
  m.pedido = { estado: "pendiente_pago", vence_en: "2999-01-01T00:00:00Z", mp_estado: "creada" };
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.crearOrder.mockResolvedValue({ orderId: "ORD1", checkoutUrl: "https://mp.test/pagar" });
});

describe("POST /api/pedidos con Mercado Pago", () => {
  it("devuelve checkoutUrl, registra la order y no manda los correos de pedido creado", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    rpcs();
    const antes = Date.now();
    const r = await pedir();
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({
      numero: "AQ-2026-000001",
      subtotalCop: 90000,
      domicilioCop: 5000,
      totalCop: 95000,
      checkoutUrl: "https://mp.test/pagar",
    });
    // La clave del pedido es la llave de idempotencia y el token de retorno.
    const orden = m.crearOrder.mock.calls[0][0];
    expect(orden).toMatchObject({
      pedidoId: CLAVE,
      tokenRetorno: CLAVE,
      numero: "AQ-2026-000001",
      totalCop: 95000,
      domicilioCop: 5000,
      // Los datos del comprador viajan juntos para el antifraude de Mercado Pago.
      comprador: { email: "cliente@correo.test" },
    });
    const minutos = (orden.venceEn.getTime() - antes) / 60_000;
    expect(minutos).toBeGreaterThan(14.9);
    expect(minutos).toBeLessThan(15.1);
    const registro = llamadas("registrar_order_mp")[0][1];
    expect(registro).toMatchObject({ p_numero: "AQ-2026-000001", p_mp_order_id: "ORD1" });
    expect(registro.p_vence_en).toBe(orden.venceEn.toISOString());
    expect(m.despues).toHaveLength(0);
  });

  it("si crearOrder falla: cancela el pedido y responde 502", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    rpcs();
    m.crearOrder.mockRejectedValue(new Error("MP caído"));
    const r = await pedir();
    expect(r.status).toBe(502);
    expect(await r.json()).toEqual({ error: "pago_no_disponible" });
    expect(llamadas("cambiar_estado_pedido")[0][1]).toEqual({
      p_numero: "AQ-2026-000001",
      p_nuevo: "cancelado",
      p_admin: null,
      p_actor: "sistema",
      p_nota: "No se pudo iniciar el pago en Mercado Pago",
    });
    expect(llamadas("registrar_order_mp")).toHaveLength(0);
    expect(m.cancelarOrder).not.toHaveBeenCalled();
  });

  it("si registrar_order_mp falla: anula la order, cancela el pedido y responde 502", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    rpcs({ error: { code: "P0001", message: "VENCIMIENTO_INVALIDO" } });
    const r = await pedir();
    expect(r.status).toBe(502);
    expect(m.cancelarOrder).toHaveBeenCalledWith("ORD1");
    expect(llamadas("cambiar_estado_pedido")).toHaveLength(1);
  });
});

describe("POST /api/pedidos repetido sobre un pedido cerrado", () => {
  it.each([
    ["ya pagado", { estado: "pagado", vence_en: "2999-01-01T00:00:00Z", mp_estado: "aprobada" }],
    ["cancelado", { estado: "cancelado", vence_en: "2999-01-01T00:00:00Z", mp_estado: "vencida" }],
    [
      "con el plazo cumplido",
      { estado: "pendiente_pago", vence_en: "2020-01-01T00:00:00Z", mp_estado: "creada" },
    ],
    ["que ya no existe", null],
  ])("pedido %s: 409 pedido_cerrado sin llamar a Mercado Pago ni cancelar", async (_, fila) => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    m.nuevo = false;
    m.pedido = fila;
    rpcs();
    const r = await pedir();
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "pedido_cerrado" });
    expect(m.crearOrder).not.toHaveBeenCalled();
    expect(llamadas("registrar_order_mp")).toHaveLength(0);
    expect(llamadas("cambiar_estado_pedido")).toHaveLength(0);
  });

  it.each([
    ["con el plazo vigente", "2999-01-01T00:00:00Z"],
    ["aunque el plazo ya pasó", "2020-01-01T00:00:00Z"],
  ])("pago en proceso %s: 409 pago_en_verificacion con el número", async (_, venceEn) => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    m.nuevo = false;
    m.pedido = { estado: "pendiente_pago", vence_en: venceEn, mp_estado: "en_proceso" };
    rpcs();
    const r = await pedir();
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "pago_en_verificacion", numero: "AQ-2026-000001" });
    expect(m.crearOrder).not.toHaveBeenCalled();
    expect(llamadas("cambiar_estado_pedido")).toHaveLength(0);
  });

  it("un pedido nuevo no pasa por esa revisión", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    m.pedido = { estado: "pagado", vence_en: "2020-01-01T00:00:00Z", mp_estado: "aprobada" };
    rpcs();
    expect((await pedir()).status).toBe(201);
  });
});

describe("POST /api/pedidos repetido (nuevo = false)", () => {
  it("si crearOrder falla: 502 sin cancelar el pedido ni la order", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    m.nuevo = false;
    rpcs();
    m.crearOrder.mockRejectedValue(new Error("MP caído"));
    const r = await pedir();
    expect(r.status).toBe(502);
    expect(await r.json()).toEqual({ error: "pago_no_disponible" });
    expect(llamadas("cambiar_estado_pedido")).toHaveLength(0);
    expect(m.cancelarOrder).not.toHaveBeenCalled();
  });

  it("si registrar_order_mp falla: 502 sin cancelar nada", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    m.nuevo = false;
    rpcs({ error: { code: "P0001", message: "PEDIDO_NO_PENDIENTE" } });
    const r = await pedir();
    expect(r.status).toBe(502);
    expect(llamadas("cambiar_estado_pedido")).toHaveLength(0);
    expect(m.cancelarOrder).not.toHaveBeenCalled();
  });

  it("si todo sale bien devuelve el mismo checkoutUrl", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    m.nuevo = false;
    rpcs();
    const r = await pedir();
    expect(r.status).toBe(201);
    expect((await r.json()).checkoutUrl).toBe("https://mp.test/pagar");
  });
});

describe("POST /api/pedidos sin Mercado Pago", () => {
  it("con MP inactivo sigue el flujo actual: respuesta sin checkoutUrl y correos de pedido creado", async () => {
    rpcs();
    const r = await pedir();
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({
      numero: "AQ-2026-000001",
      subtotalCop: 90000,
      domicilioCop: 5000,
      totalCop: 95000,
    });
    expect(m.crearOrder).not.toHaveBeenCalled();
    await m.despues[0]();
    expect(m.correosPedidoCreado).toHaveBeenCalledWith("AQ-2026-000001");
  });

  it("con envio_otra_ciudad también, aunque MP esté activo", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    m.metodo = "envio_otra_ciudad";
    rpcs();
    const r = await pedir();
    expect(r.status).toBe(201);
    expect((await r.json()).checkoutUrl).toBeUndefined();
    expect(m.crearOrder).not.toHaveBeenCalled();
    await m.despues[0]();
    expect(m.correosPedidoCreado).toHaveBeenCalledTimes(1);
  });
});

describe("POST /api/pedidos con el mínimo de pago en línea", () => {
  it("con Mercado Pago y subtotal bajo el mínimo: 422 monto_minimo sin crear el pedido", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    rpcs();
    m.subtotalServidor = 14999;
    const r = await pedir();
    expect(r.status).toBe(422);
    expect(await r.json()).toEqual({ error: "monto_minimo" });
    expect(llamadas("crear_pedido")).toHaveLength(0);
    expect(m.crearOrder).not.toHaveBeenCalled();
  });

  it("justo en el mínimo sí crea el pedido", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    rpcs();
    m.subtotalServidor = 15000;
    const r = await pedir();
    expect(r.status).toBe(201);
  });

  it("envío a otra ciudad no tiene mínimo", async () => {
    vi.stubEnv("MP_PAGOS_ACTIVO", "true");
    rpcs();
    m.metodo = "envio_otra_ciudad";
    m.subtotalServidor = 1000;
    const r = await pedir();
    expect(llamadas("crear_pedido")).toHaveLength(1);
    expect(r.status).not.toBe(422);
  });

  it("con Mercado Pago apagado no hay mínimo", async () => {
    rpcs();
    m.subtotalServidor = 1000;
    const r = await pedir();
    expect(llamadas("crear_pedido")).toHaveLength(1);
    expect(r.status).not.toBe(422);
  });
});
