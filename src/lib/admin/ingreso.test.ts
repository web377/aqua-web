import { describe, expect, it } from "vitest";
import { resultadoDeIngreso } from "./ingreso";

const base = { codigoError: undefined, hayUsuario: true, esAdmin: true };

describe("resultadoDeIngreso", () => {
  it("distingue un CAPTCHA rechazado de unas credenciales malas", () => {
    expect(
      resultadoDeIngreso({ ...base, codigoError: "captcha_failed", hayUsuario: false }),
    ).toBe("verificacion");
    expect(
      resultadoDeIngreso({ ...base, codigoError: "invalid_credentials", hayUsuario: false }),
    ).toBe("credenciales");
  });

  it("un error sin código conocido o sin usuario no deja entrar", () => {
    expect(resultadoDeIngreso({ ...base, codigoError: "" })).toBe("credenciales");
    expect(resultadoDeIngreso({ ...base, hayUsuario: false })).toBe("credenciales");
  });

  it("solo una cuenta de administradora entra", () => {
    expect(resultadoDeIngreso({ ...base, esAdmin: false })).toBe("sin_acceso");
    expect(resultadoDeIngreso(base)).toBe("ok");
  });
});
