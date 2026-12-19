import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// El SDK se simula: sin red. Las clases de error se conservan para clasificar.
const create = vi.fn();
const get = vi.fn();
const cancel = vi.fn();
const refund = vi.fn();
vi.mock("mercadopago", async (importOriginal) => {
  const real = await importOriginal<typeof import("mercadopago")>();
  return {
    ...real,
    MercadoPagoConfig: vi.fn(),
    Order: vi.fn(function () {
      return { create, get, cancel, refund };
    }),
  };
});

import { MPAuthenticationError, MPBadRequestError, MPConnectionError } from "mercadopago";
import { cancelarOrder, consultarOrder, crearOrder, ErrorMercadoPago, reembolsarOrder } from "./cliente.ts";

beforeEach(() => {
  vi.stubEnv("MP_PAGOS_ACTIVO", "true");
  vi.stubEnv("MP_ACCESS_TOKEN", "token-de-prueba");
  vi.stubEnv("MP_WEBHOOK_SECRET", "secreto-de-prueba");
  vi.stubEnv("SITE_URL", "https://tienda.test/");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("crearOrder", () => {
  it("arma el body: monto, referencia, ítem único, URLs, vencimiento y llave de idempotencia", async () => {
    create.mockResolvedValue({ id: "ORD1", checkout_url: "https://mp.test/pagar" });
    const ahora = new Date("2026-12-17T15:00:00Z");

    const resultado = await crearOrder({
      pedidoId: "pedido-uuid-1",
      numero: "AQ-0001",
      totalCop: 125000,
      comprador: {
        email: "cliente@correo.test",
        nombre: "Ana Gómez",
        tipoDocumento: "CC",
        numeroDocumento: "123456",
        telefono: "3001234567",
      },
      articulos: [
        { nombre: "Cloro", presentacion: "1 kg", aroma: null, cantidad: 2, precioUnitarioCop: 50000 },
      ],
      domicilioCop: 25000,
      venceEn: new Date(ahora.getTime() + 15 * 60_000),
      tokenRetorno: "clave retorno/1",
      ahora,
    });

    expect(resultado).toEqual({ orderId: "ORD1", checkoutUrl: "https://mp.test/pagar" });
    const { body, requestOptions } = create.mock.calls[0][0];
    const retorno = "https://tienda.test/pago/resultado?pedido=AQ-0001&c=clave%20retorno%2F1";
    expect(body).toMatchObject({
      type: "online",
      total_amount: "125000",
      external_reference: "AQ-0001",
      payer: {
        email: "cliente@correo.test",
        first_name: "Ana",
        last_name: "Gómez",
        entity_type: "individual",
        identification: { type: "CC", number: "123456" },
        phone: { area_code: "57", number: "3001234567" },
      },
      expiration_time: "PT15M",
      config: {
        online: {
          success_url: retorno,
          failure_url: retorno,
          pending_url: retorno,
          auto_return: "all",
        },
        payment_method: { not_allowed_types: ["ticket", "atm"] },
      },
    });
    // Las notificaciones se configuran en el panel de Mercado Pago, no en el body.
    expect(JSON.stringify(body)).not.toContain("callback_url");
    expect(JSON.stringify(body)).not.toContain("notification");
    // Productos reales más domicilio: la suma es igual al total.
    expect(body.items).toEqual([
      { title: "Cloro - 1 kg", quantity: 2, unit_price: "50000", currency_id: "COP" },
      { title: "Domicilio", quantity: 1, unit_price: "25000", currency_id: "COP" },
    ]);
    expect(requestOptions).toMatchObject({ idempotencyKey: "pedido-uuid-1", timeout: 10_000 });
  });

  it("clasifica los errores sin exponer el cuerpo de la respuesta", async () => {
    const datos = {
      pedidoId: "p",
      numero: "AQ-1",
      totalCop: 1000,
      comprador: {
        email: "secreto@correo.test",
        nombre: "Secreto Prueba",
        tipoDocumento: "CC",
        numeroDocumento: "1",
        telefono: "3000000000",
      },
      venceEn: new Date(Date.now() + 600_000),
      tokenRetorno: "t",
    };
    create.mockRejectedValueOnce(new MPConnectionError(new Error("socket cliente@correo.test")));
    await expect(crearOrder(datos)).rejects.toMatchObject({ code: "MP_RED" });

    create.mockRejectedValueOnce(new MPAuthenticationError({ status: 401, message: "token-de-prueba malo" }));
    const auth = await crearOrder(datos).catch((e) => e);
    expect(auth).toBeInstanceOf(ErrorMercadoPago);
    expect(auth.code).toBe("MP_AUTENTICACION");
    expect(auth.message).not.toContain("token-de-prueba");

    create.mockRejectedValueOnce(new MPBadRequestError({ status: 400, message: "secreto@correo.test inválido" }));
    const rechazo = await crearOrder(datos).catch((e) => e);
    expect(rechazo.code).toBe("MP_RECHAZO");
    expect(rechazo.message).not.toContain("secreto@correo.test");
  });
});

describe("reembolsarOrder", () => {
  it("usa la llave de idempotencia fija reembolso-{orderId}", async () => {
    refund.mockResolvedValue({});
    await reembolsarOrder("ORD9");
    await reembolsarOrder("ORD9");
    expect(refund.mock.calls[0][0]).toMatchObject({
      id: "ORD9",
      requestOptions: { idempotencyKey: "reembolso-ORD9", timeout: 10_000 },
    });
    expect(refund.mock.calls[1][0].requestOptions.idempotencyKey).toBe("reembolso-ORD9");
    // Reembolso total: sin body.
    expect(refund.mock.calls[0][0].body).toBeUndefined();
  });
});

describe("consultarOrder y cancelarOrder", () => {
  it("consultarOrder devuelve número, estado y monto", async () => {
    get.mockResolvedValue({
      id: "ORD2",
      external_reference: "AQ-0002",
      status: "processed",
      status_detail: "accredited",
      total_paid_amount: "5000.00",
      transactions: { payments: [{ status: "processed", status_detail: "accredited", paid_amount: "5000.00" }] },
    });
    expect(await consultarOrder("ORD2")).toEqual({
      orderId: "ORD2",
      numero: "AQ-0002",
      estado: "aprobada",
      montoCop: 5000,
    });
  });

  it("cancelarOrder usa una llave fija por order", async () => {
    cancel.mockResolvedValue({});
    await cancelarOrder("ORD3");
    expect(cancel.mock.calls[0][0].requestOptions.idempotencyKey).toBe("cancelar-ORD3");
  });
});
