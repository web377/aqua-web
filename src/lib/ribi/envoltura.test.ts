import { describe, expect, it } from "vitest";
import { ErrorRibi, extraerDatos, normalizarEnvoltura } from "./envoltura.ts";

describe("normalizarEnvoltura", () => {
  it("acepta la envoltura con minúscula inicial", () => {
    const r = normalizarEnvoltura({
      success: true,
      code: "OK",
      message: "listo",
      data: [1, 2],
      errors: [],
      timestamp: "2026-11-30T10:00:00Z",
    });
    expect(r).toEqual({
      success: true,
      code: "OK",
      message: "listo",
      data: [1, 2],
      errors: [],
      timestamp: "2026-11-30T10:00:00Z",
    });
  });

  it("acepta la envoltura con mayúscula inicial", () => {
    const r = normalizarEnvoltura({
      Success: true,
      Code: "OK",
      Message: "listo",
      Data: { token: "abc" },
      Errors: [],
      Timestamp: "2026-11-30T10:00:00Z",
    });
    expect(r.success).toBe(true);
    expect(r.code).toBe("OK");
    expect(r.message).toBe("listo");
    expect(r.data).toEqual({ token: "abc" });
  });

  it("convierte un error de validación de .NET", () => {
    const r = normalizarEnvoltura({
      title: "One or more validation errors occurred.",
      status: 400,
      errors: { IdUsuario: ["El campo es obligatorio."] },
    });
    expect(r.success).toBe(false);
    expect(r.code).toBe("VALIDACION");
    expect(r.message).toContain("One or more validation errors occurred.");
    expect(r.message).toContain("IdUsuario: El campo es obligatorio.");
  });

  it("rechaza algo que no es una envoltura", () => {
    expect(() => normalizarEnvoltura(null)).toThrow(ErrorRibi);
    expect(() => normalizarEnvoltura("<html>")).toThrow(ErrorRibi);
    expect(() => normalizarEnvoltura([])).toThrow(ErrorRibi);
    expect(() => normalizarEnvoltura({ foo: 1 })).toThrow(ErrorRibi);
  });
});

describe("extraerDatos", () => {
  it("devuelve data cuando success es true", () => {
    expect(extraerDatos({ success: true, data: [1] })).toEqual([1]);
    expect(extraerDatos({ Success: true, Data: [2] })).toEqual([2]);
  });

  it("lanza ErrorRibi con code y message cuando no es exitosa", () => {
    try {
      extraerDatos({
        Success: false,
        Code: "CREDENCIALES",
        Message: "Usuario o clave incorrectos",
        Errors: ["detalle uno"],
      });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ErrorRibi);
      const e = error as ErrorRibi;
      expect(e.code).toBe("CREDENCIALES");
      expect(e.message).toBe("Usuario o clave incorrectos");
      expect(e.detalles).toEqual(["detalle uno"]);
    }
  });

  it("lanza ErrorRibi con code VALIDACION ante un error de .NET", () => {
    try {
      extraerDatos({
        title: "Bad Request",
        status: 400,
        errors: { password: ["Requerido"] },
      });
      expect.unreachable();
    } catch (error) {
      expect((error as ErrorRibi).code).toBe("VALIDACION");
    }
  });
});
