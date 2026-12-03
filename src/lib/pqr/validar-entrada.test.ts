import { describe, expect, it } from "vitest";
import { ORDEN_CAMPOS_PQR, validarCamposPqr } from "./validar-entrada";

const valido = {
  tipo: "queja",
  nombre: "  Persona de Prueba ",
  tipoDocumento: "CC",
  numeroDocumento: "12345678",
  email: " Prueba@Ejemplo.CO ",
  telefono: "300 000 0000",
  numeroPedido: "",
  mensaje: "  Primera línea\r\nsegunda ",
  autorizaDatos: true,
  turnstileToken: "token",
};

const errores = (cambios: object) => {
  const r = validarCamposPqr({ ...valido, ...cambios });
  return "errores" in r ? Object.keys(r.errores) : [];
};

describe("validarCamposPqr", () => {
  it("recorta y normaliza una entrada válida", () => {
    const r = validarCamposPqr(valido);
    expect("datos" in r && r.datos).toMatchObject({
      nombre: "Persona de Prueba",
      email: "prueba@ejemplo.co",
      telefono: "3000000000",
      numeroPedido: null,
      mensaje: "Primera línea\nsegunda",
    });
  });

  it("sin cuerpo marca todos los campos obligatorios", () => {
    const r = validarCamposPqr(null);
    expect("errores" in r && Object.keys(r.errores)).toEqual(
      ORDEN_CAMPOS_PQR.filter((c) => c !== "numeroPedido"),
    );
  });

  it("rechaza tipos fuera de la lista, incluidas propiedades heredadas", () => {
    for (const tipo of ["otro", "toString", ""]) {
      expect(errores({ tipo })).toEqual(["tipo"]);
    }
  });

  it("el número de pedido es opcional pero con formato", () => {
    expect(errores({ numeroPedido: "aq-2026-000001" })).toEqual([]);
    expect(errores({ numeroPedido: "000001" })).toEqual(["numeroPedido"]);
  });

  it("limita el mensaje a 2000 caracteres", () => {
    expect(errores({ mensaje: "a".repeat(2000) })).toEqual([]);
    expect(errores({ mensaje: "a".repeat(2001) })).toEqual(["mensaje"]);
    expect(errores({ mensaje: "   " })).toEqual(["mensaje"]);
  });

  it("la autorización debe ser exactamente true", () => {
    for (const autorizaDatos of [false, "true", 1, undefined]) {
      expect(errores({ autorizaDatos })).toEqual(["autorizaDatos"]);
    }
  });

  it("revisa documento, correo, celular y token", () => {
    expect(
      errores({ numeroDocumento: "12a", email: "a@b", telefono: "123", turnstileToken: "" }),
    ).toEqual(["numeroDocumento", "email", "telefono", "turnstileToken"]);
  });
});
