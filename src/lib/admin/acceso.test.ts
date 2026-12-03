import { beforeEach, describe, expect, it, vi } from "vitest";

// "server-only" lanza un error fuera de un componente de servidor.
vi.mock("server-only", () => ({}));

const auth = { getUser: vi.fn(), getClaims: vi.fn(), signOut: vi.fn() };
vi.mock("../supabase/sesion", () => ({ crearClienteSesion: async () => ({ auth }) }));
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
  function sesion(usuario: object | null, amr?: unknown) {
    auth.getUser.mockResolvedValue({ data: { user: usuario } });
    auth.getClaims.mockResolvedValue({ data: amr ? { claims: { amr } } : null });
  }

  beforeEach(() => vi.resetAllMocks());

  it("deja pasar a un admin que entró con contraseña", async () => {
    sesion(admin, [{ method: "password" }]);
    await expect(requerirAdmin()).resolves.toBe(admin);
  });

  it("rechaza a un admin que entró por código o sin claims, sin cerrar su sesión", async () => {
    for (const amr of [[{ method: "otp" }], undefined]) {
      sesion(admin, amr);
      await expect(requerirAdmin()).rejects.toHaveProperty("message", "redirige /admin/ingresar");
    }
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("redirige a quien no es admin sin cerrar su sesión", async () => {
    sesion({ id: "c1", app_metadata: {} }, [{ method: "password" }]);
    await expect(requerirAdmin()).rejects.toThrow("redirige /admin/ingresar?error=sin_acceso");
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("sin sesión redirige al ingreso", async () => {
    sesion(null);
    await expect(requerirAdmin()).rejects.toHaveProperty("message", "redirige /admin/ingresar");
  });
});
