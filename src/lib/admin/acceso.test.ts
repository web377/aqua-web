import { beforeEach, describe, expect, it, vi } from "vitest";

// "server-only" lanza un error fuera de un componente de servidor.
vi.mock("server-only", () => ({}));

const auth = { getUser: vi.fn(), getClaims: vi.fn(), signOut: vi.fn() };
vi.mock("../supabase/sesion", () => ({ crearClienteSesion: async () => ({ auth }) }));
const galletas = { get: vi.fn(), set: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => galletas }));
// redirect() corta la ejecución lanzando una excepción.
vi.mock("next/navigation", () => ({
  redirect: (ruta: string) => {
    throw new Error(`redirige ${ruta}`);
  },
}));

const { esAdmin, ingresoConContrasena, requerirAdmin } = await import("./acceso");

describe("esAdmin", () => {
  it("con app_metadata.rol = admin es true", () => {
    expect(esAdmin({ app_metadata: { rol: "admin" } })).toBe(true);
  });

  it("sin usuario o sin app_metadata es false", () => {
    expect(esAdmin(null)).toBe(false);
    expect(esAdmin(undefined)).toBe(false);
    expect(esAdmin({})).toBe(false);
    expect(esAdmin({ app_metadata: {} })).toBe(false);
  });

  it("con otro rol es false", () => {
    expect(esAdmin({ app_metadata: { rol: "cliente" } })).toBe(false);
    expect(esAdmin({ app_metadata: { rol: "Admin" } })).toBe(false);
    expect(esAdmin({ app_metadata: { role: "admin" } })).toBe(false);
  });

  it("un rol en user_metadata no cuenta", () => {
    const usuario = { app_metadata: {}, user_metadata: { rol: "admin" } };
    expect(esAdmin(usuario)).toBe(false);
  });
});

describe("ingresoConContrasena", () => {
  it("acepta el método password en los dos formatos de amr", () => {
    expect(ingresoConContrasena([{ method: "password", timestamp: 1 }])).toBe(true);
    expect(ingresoConContrasena(["password"])).toBe(true);
    expect(ingresoConContrasena([{ method: "totp" }, { method: "password" }])).toBe(true);
  });

  it("rechaza el código por correo y un amr ausente o raro", () => {
    for (const amr of [[{ method: "otp" }], ["otp"], [], [null], undefined, null, "password"]) {
      expect(ingresoConContrasena(amr)).toBe(false);
    }
  });
});

describe("requerirAdmin", () => {
  const admin = { id: "a1", app_metadata: { rol: "admin" } };
  const conContrasena = () => [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }];

  function sesion(usuario: object | null, amr?: unknown, actividad = Date.now()) {
    auth.getUser.mockResolvedValue({ data: { user: usuario } });
    auth.getClaims.mockResolvedValue({ data: amr ? { claims: { amr } } : null });
    galletas.get.mockReturnValue({ value: String(actividad) });
  }

  beforeEach(() => vi.resetAllMocks());

  it("deja pasar a un admin que entró con contraseña", async () => {
    sesion(admin, conContrasena());
    await expect(requerirAdmin()).resolves.toBe(admin);
  });

  it("con la sesión vencida la cierra solo en este equipo y borra la cookie", async () => {
    sesion(admin, conContrasena(), Date.now() - 121 * 60 * 1000);
    await expect(requerirAdmin()).rejects.toThrow("redirige /admin/ingresar?motivo=sesion_vencida");
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(galletas.set).toHaveBeenCalledWith(
      "aqua_panel_actividad",
      "",
      expect.objectContaining({ maxAge: 0, path: "/admin" }),
    );
  });

  it("si no puede escribir cookies (al renderizar), cierra en la ruta", async () => {
    sesion(admin, conContrasena(), Date.now() - 121 * 60 * 1000);
    galletas.set.mockImplementation(() => {
      throw new Error("solo lectura");
    });
    await expect(requerirAdmin()).rejects.toThrow("redirige /admin/sesion-vencida");
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("rechaza a un admin que entró por código o sin claims, sin cerrar su sesión", async () => {
    for (const amr of [[{ method: "otp" }], undefined]) {
      sesion(admin, amr);
      await expect(requerirAdmin()).rejects.toHaveProperty("message", "redirige /admin/ingresar");
    }
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("redirige a quien no es admin sin cerrar su sesión", async () => {
    sesion({ id: "c1", app_metadata: {} }, conContrasena());
    await expect(requerirAdmin()).rejects.toThrow("redirige /admin/ingresar?error=sin_acceso");
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("sin sesión redirige al ingreso", async () => {
    sesion(null);
    await expect(requerirAdmin()).rejects.toHaveProperty("message", "redirige /admin/ingresar");
  });
});
