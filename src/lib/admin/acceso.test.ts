import { describe, expect, it, vi } from "vitest";

// "server-only" lanza un error fuera de un componente de servidor.
vi.mock("server-only", () => ({}));

const { esAdmin } = await import("./acceso");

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
