import { afterEach, describe, expect, it, vi } from "vitest";

// "server-only" lanza un error fuera de un componente de servidor.
vi.mock("server-only", () => ({}));
import { crearClienteRibi } from "./cliente.ts";
import { leerConexion, leerParametros } from "./config.ts";

const AHORA = Date.parse("2026-12-04T15:00:00Z");
const config = { url: "https://ribi.test/", usuario: "web", clave: "x", apiKey: "k" };

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status });
const login = (token: string, minutos = 60) =>
  json({
    Success: true,
    Code: "OK",
    Data: { token, expiraEn: new Date(AHORA + minutos * 60_000).toISOString(), idUsuario: "WEB1" },
  });
const timeout = () => Promise.reject(Object.assign(new Error("t"), { name: "TimeoutError" }));

function preparar(...respuestas: (() => Response | Promise<Response>)[]) {
  const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(async () => {
    const siguiente = respuestas.shift();
    if (!siguiente) throw new Error("petición de más");
    return siguiente();
  });
  vi.stubGlobal("fetch", fetch);
  const logs: string[] = [];
  let reloj = AHORA;
  const cliente = crearClienteRibi(config, {
    ahora: () => reloj,
    registrar: (linea) => logs.push(linea),
  });
  const rutas = () => fetch.mock.calls.map(([url]) => url.pathname);
  return { cliente, fetch, logs, rutas, avanzar: (ms: number) => (reloj += ms) };
}

afterEach(() => vi.unstubAllGlobals());

describe("cliente de Ribi", () => {
  it("inicia sesión con la llave y reutiliza el token hasta 60 s antes de vencer", async () => {
    const t = preparar(
      () => login("uno", 10),
      () => json([1]),
      () => json({ success: true, data: [2] }),
      () => login("dos"),
      () => json([3]),
    );
    expect(await t.cliente.get("/api/a")).toEqual([1]);
    t.avanzar(8 * 60_000);
    expect(await t.cliente.get("/api/a")).toEqual([2]);
    t.avanzar(61_000);
    expect(await t.cliente.get("/api/a")).toEqual([3]);
    expect(t.rutas().filter((r) => r === "/api/Auth/login")).toHaveLength(2);
    expect(t.fetch.mock.calls[0][1].headers).toMatchObject({ "X-Api-Key": "k" });
    expect(await t.cliente.idUsuario()).toBe("WEB1");
  });

  it("ante un 401 hace login una vez más y reintenta", async () => {
    const t = preparar(
      () => login("uno"),
      () => json({}, 401),
      () => login("dos"),
      () => json({ ok: 1 }),
    );
    expect(await t.cliente.post("/api/Pedidos", {})).toEqual({ ok: 1 });
    expect(t.fetch.mock.calls[3][1].headers).toMatchObject({ Authorization: "Bearer dos" });
  });

  it("un segundo 401 no se reintenta", async () => {
    const t = preparar(
      () => login("uno"),
      () => json({}, 401),
      () => login("dos"),
      () => json({}, 401),
    );
    await expect(t.cliente.get("/api/a")).rejects.toMatchObject({
      status: 401,
      clasificacion: "no_reintentable",
    });
  });

  it.each([
    ["5xx", () => json({}, 503), "HTTP_503", "reintentable"],
    ["red", () => Promise.reject(new TypeError("fetch failed")), "RED", "reintentable"],
    ["tiempo límite en GET", timeout, "TIMEOUT", "reintentable"],
    ["4xx", () => json({ title: "Conflict" }, 409), "HTTP_409", "no_reintentable"],
    [
      "BUSINESS_ERROR",
      () => json({ Success: false, Code: "BUSINESS_ERROR", Message: "m" }),
      "BUSINESS_ERROR",
      "no_reintentable",
    ],
    [
      "VALIDATION con 500",
      () => json({ success: false, code: "VALIDATION_ERROR" }, 500),
      "VALIDATION_ERROR",
      "no_reintentable",
    ],
  ])("clasifica %s", async (_nombre, respuesta, code, clasificacion) => {
    const t = preparar(() => login("uno"), respuesta);
    await expect(t.cliente.get("/api/a")).rejects.toMatchObject({ code, clasificacion });
  });

  it("un tiempo límite en un POST es ambiguo y no se reintenta", async () => {
    const t = preparar(() => login("uno"), timeout);
    await expect(t.cliente.post("/api/Pedidos", {})).rejects.toMatchObject({
      clasificacion: "ambiguo",
    });
    expect(t.fetch).toHaveBeenCalledTimes(2);
    expect(t.fetch.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("en los logs solo van endpoint, código y clasificación", async () => {
    const t = preparar(
      () => login("uno"),
      () => json({ success: false, code: "BUSINESS_ERROR", message: "Ana 123456" }),
    );
    await expect(
      t.cliente.get("/api/Clientes/123456", undefined, "/api/Clientes/{idCliente}"),
    ).rejects.toThrow();
    expect(t.logs).toEqual(["[ribi] GET /api/Clientes/{idCliente} BUSINESS_ERROR no_reintentable"]);
  });
});

describe("configuración de Ribi", () => {
  const env = {
    RIBI_API_URL: "http://ribi.test",
    RIBI_API_KEY: "k",
    RIBI_USER: "u",
    RIBI_PASSWORD: "p",
  };

  it("en producción exige https", () => {
    expect(() => leerConexion({ ...env, NODE_ENV: "production" })).toThrow("https://");
    expect(() => leerConexion({})).toThrow("RIBI_API_URL");
    expect(leerConexion(env).url).toBe("http://ribi.test");
  });

  it("trae los valores acordados y deja en null lo pendiente", () => {
    expect(leerParametros({})).toEqual({
      listaPrecio: 1,
      bodega: null,
      vendedor: null,
      refDomicilio: "VR018",
      centroCosto: null,
      valorIncluyeIva: null,
    });
  });

  it("bodega, vendedor y centro de costo solo valen con su formato", () => {
    expect(
      leerParametros({ RIBI_BODEGA: "002", RIBI_VENDEDOR: "07", RIBI_CENTRO_COSTO: "22" }),
    ).toMatchObject({ bodega: "002", vendedor: "07", centroCosto: "22" });
    for (const mal of ["", "2", "0002", "00a", " 002"]) {
      expect(leerParametros({ RIBI_BODEGA: mal }).bodega).toBeNull();
    }
    for (const mal of ["", "7", "007", "a7"]) {
      expect(leerParametros({ RIBI_VENDEDOR: mal }).vendedor).toBeNull();
    }
    for (const mal of ["", "1", "00", "23", "001"]) {
      expect(leerParametros({ RIBI_CENTRO_COSTO: mal }).centroCosto).toBeNull();
    }
  });
});
