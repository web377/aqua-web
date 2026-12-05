import { describe, expect, it } from "vitest";
import { fechaAutorizacion, resultadoDeEnvio } from "./ingreso";
import { precargar } from "./precarga";

describe("resultadoDeEnvio", () => {
  it("no revela si el correo tiene cuenta", () => {
    expect(resultadoDeEnvio(null)).toBe("enviado");
    for (const code of ["signup_disabled", "otp_disabled", "user_banned"]) {
      expect(resultadoDeEnvio({ code, status: 422 })).toBe("enviado");
    }
  });

  it("distingue la verificación, la espera y los demás fallos", () => {
    expect(resultadoDeEnvio({ code: "captcha_failed", status: 400 })).toBe("verificacion");
    expect(resultadoDeEnvio({ code: "over_email_send_rate_limit", status: 429 })).toBe("espera");
    expect(resultadoDeEnvio({ code: "unexpected_failure", status: 500 })).toBe("fallo");
    expect(resultadoDeEnvio({})).toBe("fallo");
  });
});

describe("fechaAutorizacion", () => {
  it("solo acepta una fecha válida", () => {
    const fecha = "2026-12-05T15:00:00.000Z";
    expect(fechaAutorizacion({ autorizacion_datos_en: fecha })).toBe(fecha);
    for (const malo of [undefined, {}, { autorizacion_datos_en: "ayer" }, { autorizacion_datos_en: 1 }]) {
      expect(fechaAutorizacion(malo)).toBeNull();
    }
  });
});

describe("precargar", () => {
  const vacio = { tipoDocumento: "CC", numeroDocumento: "", nombre: "", email: "", telefono: "" };
  const cliente = {
    nombre: "Ana Pérez",
    tipoDocumento: "NIT" as const,
    numeroDocumento: "900123456",
    telefono: "3001234567",
  };

  it("llena los campos vacíos", () => {
    expect(precargar(vacio, "ana@ejemplo.co", cliente)).toEqual({
      ...cliente,
      email: "ana@ejemplo.co",
    });
  });

  it("no pisa lo escrito ni cambia el tipo de un documento escrito", () => {
    const escrito = { ...vacio, nombre: "Otra persona", numeroDocumento: "111111" };
    expect(precargar(escrito, "ana@ejemplo.co", cliente)).toMatchObject({
      nombre: "Otra persona",
      tipoDocumento: "CC",
      numeroDocumento: "111111",
    });
  });
});
