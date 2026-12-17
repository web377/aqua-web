import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// "server-only" lanza un error fuera de un componente de servidor.
vi.mock("server-only", () => ({}));
import { verificarFirmaWebhook } from "./firma.ts";

const SECRETO = "secreto-de-prueba";
const DATA_ID = "ord01abc";
const REQUEST_ID = "req-123";

// Misma construcción que documenta Mercado Pago, calculada aquí de forma independiente.
function firmar(ts: number, secreto = SECRETO, dataId = DATA_ID) {
  const manifest = `id:${dataId};request-id:${REQUEST_ID};ts:${ts};`;
  const hash = createHmac("sha256", secreto).update(manifest).digest("hex");
  return `ts=${ts},v1=${hash}`;
}
const ahoraSeg = () => Math.floor(Date.now() / 1000);

beforeEach(() => {
  vi.stubEnv("MP_PAGOS_ACTIVO", "true");
  vi.stubEnv("MP_ACCESS_TOKEN", "token-de-prueba");
  vi.stubEnv("MP_WEBHOOK_SECRET", SECRETO);
  vi.stubEnv("SITE_URL", "https://tienda.test");
});
afterEach(() => vi.unstubAllEnvs());

describe("verificarFirmaWebhook", () => {
  it("acepta una firma válida", () => {
    expect(
      verificarFirmaWebhook({ xSignature: firmar(ahoraSeg()), xRequestId: REQUEST_ID, dataId: DATA_ID }),
    ).toEqual({ valida: true });
  });

  it("rechaza una firma alterada", () => {
    const firma = firmar(ahoraSeg()).replace(/.$/, (c) => (c === "0" ? "1" : "0"));
    expect(verificarFirmaWebhook({ xSignature: firma, xRequestId: REQUEST_ID, dataId: DATA_ID })).toEqual({
      valida: false,
      motivo: "SignatureMismatch",
    });
  });

  it("rechaza si cambia el id de los datos o el secreto", () => {
    const firma = firmar(ahoraSeg());
    expect(verificarFirmaWebhook({ xSignature: firma, xRequestId: REQUEST_ID, dataId: "otra" }).valida).toBe(false);
    expect(
      verificarFirmaWebhook({ xSignature: firmar(ahoraSeg(), "otro"), xRequestId: REQUEST_ID, dataId: DATA_ID })
        .valida,
    ).toBe(false);
  });

  it("rechaza si falta el encabezado", () => {
    expect(verificarFirmaWebhook({ xSignature: null, xRequestId: REQUEST_ID, dataId: DATA_ID })).toEqual({
      valida: false,
      motivo: "MissingSignatureHeader",
    });
    expect(verificarFirmaWebhook({ xSignature: "", xRequestId: REQUEST_ID, dataId: DATA_ID }).valida).toBe(false);
  });

  it("acepta la firma hecha con el id en minúsculas (id alfanumérico en mayúsculas)", () => {
    const idMayusculas = "ORD01ABC";
    expect(
      verificarFirmaWebhook({
        xSignature: firmar(ahoraSeg(), SECRETO, "ord01abc"),
        xRequestId: REQUEST_ID,
        dataId: idMayusculas,
      }),
    ).toEqual({ valida: true });
    // Y sigue rechazando una firma que no es de ninguna de las dos formas.
    expect(
      verificarFirmaWebhook({
        xSignature: firmar(ahoraSeg(), SECRETO, "otro"),
        xRequestId: REQUEST_ID,
        dataId: idMayusculas,
      }).valida,
    ).toBe(false);
  });

  it("no depende de la hora: una firma válida y antigua también pasa", () => {
    expect(
      verificarFirmaWebhook({
        xSignature: firmar(ahoraSeg() - 86_400),
        xRequestId: REQUEST_ID,
        dataId: DATA_ID,
      }),
    ).toEqual({ valida: true });
  });

  it("sin configuración rechaza y no lanza", () => {
    vi.stubEnv("MP_WEBHOOK_SECRET", "");
    expect(
      verificarFirmaWebhook({ xSignature: firmar(ahoraSeg()), xRequestId: REQUEST_ID, dataId: DATA_ID }),
    ).toEqual({ valida: false, motivo: "CONFIGURACION" });
  });
});
