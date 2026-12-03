import { describe, expect, it, vi } from "vitest";
import { intentarIngreso } from "./ingreso";

const pasos = (valido: boolean) => ({
  verificar: vi.fn(async () => valido),
  autenticar: vi.fn(async () => "ok" as const),
});

describe("intentarIngreso", () => {
  it("si la verificación falla no comprueba las credenciales", async () => {
    const p = pasos(false);
    expect(await intentarIngreso({ token: "t", ip: null }, p)).toBe("verificacion");
    expect(p.autenticar).not.toHaveBeenCalled();
  });

  it("sin token o con uno desmedido ni siquiera consulta a Cloudflare", async () => {
    for (const token of ["", "a".repeat(2049)]) {
      const p = pasos(true);
      expect(await intentarIngreso({ token, ip: null }, p)).toBe("verificacion");
      expect(p.verificar).not.toHaveBeenCalled();
      expect(p.autenticar).not.toHaveBeenCalled();
    }
  });

  it("con la verificación correcta sigue con las credenciales", async () => {
    const p = pasos(true);
    expect(await intentarIngreso({ token: "t", ip: "203.0.113.1" }, p)).toBe("ok");
    expect(p.verificar).toHaveBeenCalledWith("t", "203.0.113.1");
    expect(p.autenticar).toHaveBeenCalledOnce();
  });
});
