import { describe, expect, it } from "vitest";
import { clienteDeUsuario, esPedidoDelCliente } from "./pedidos";

const VERIFICADO = "2026-12-01T00:00:00Z";

describe("clienteDeUsuario", () => {
  it("toma el correo solo si está verificado, en minúsculas", () => {
    expect(
      clienteDeUsuario({ id: "u1", email: "Persona@Ejemplo.co", email_confirmed_at: VERIFICADO }),
    ).toEqual({ id: "u1", correoVerificado: "persona@ejemplo.co" });
    expect(clienteDeUsuario({ id: "u1", email: "persona@ejemplo.co" }).correoVerificado).toBeNull();
    expect(
      clienteDeUsuario({ id: "u1", email: "", email_confirmed_at: VERIFICADO }).correoVerificado,
    ).toBeNull();
  });
});

describe("esPedidoDelCliente", () => {
  const cliente = { id: "u1", correoVerificado: "persona@ejemplo.co" };

  it("incluye los de su cuenta, aunque lleven otro correo", () => {
    expect(esPedidoDelCliente({ user_id: "u1", email: "otro@ejemplo.co" }, cliente)).toBe(true);
  });

  it("incluye los de invitado con su correo verificado", () => {
    expect(esPedidoDelCliente({ user_id: null, email: "persona@ejemplo.co" }, cliente)).toBe(true);
    expect(esPedidoDelCliente({ user_id: null, email: " PERSONA@ejemplo.co " }, cliente)).toBe(true);
  });

  it("no incluye invitados con otro correo", () => {
    expect(esPedidoDelCliente({ user_id: null, email: "otro@ejemplo.co" }, cliente)).toBe(false);
  });

  it("sin correo verificado no vincula pedidos de invitado", () => {
    const sinVerificar = { id: "u1", correoVerificado: null };
    expect(esPedidoDelCliente({ user_id: null, email: "persona@ejemplo.co" }, sinVerificar)).toBe(
      false,
    );
    expect(esPedidoDelCliente({ user_id: null, email: "" }, sinVerificar)).toBe(false);
  });

  it("no incluye pedidos de otra cuenta aunque coincida el correo", () => {
    expect(esPedidoDelCliente({ user_id: "u2", email: "persona@ejemplo.co" }, cliente)).toBe(false);
  });
});
