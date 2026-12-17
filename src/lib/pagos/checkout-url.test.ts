import { describe, expect, it } from "vitest";
import { urlDePagoValida } from "./checkout-url.ts";

describe("urlDePagoValida", () => {
  it("acepta https de mercadopago.com.co y sus subdominios", () => {
    expect(urlDePagoValida("https://www.mercadopago.com.co/checkout/v1/redirect?pref=1")).toBe(
      "https://www.mercadopago.com.co/checkout/v1/redirect?pref=1",
    );
    expect(urlDePagoValida("https://mercadopago.com.co/pagar")).toBe("https://mercadopago.com.co/pagar");
  });

  it("rechaza http", () => {
    expect(urlDePagoValida("http://www.mercadopago.com.co/pagar")).toBeNull();
  });

  it("rechaza otros dominios, incluso los que lo imitan", () => {
    expect(urlDePagoValida("https://example.com/pagar")).toBeNull();
    expect(urlDePagoValida("https://mercadopago.com/pagar")).toBeNull();
    expect(urlDePagoValida("https://evilmercadopago.com.co/pagar")).toBeNull();
    expect(urlDePagoValida("https://mercadopago.com.co.evil.com/pagar")).toBeNull();
    expect(urlDePagoValida("https://mercadopago.com.co@evil.com/pagar")).toBeNull();
    expect(urlDePagoValida("https://evil.com/?u=https://mercadopago.com.co")).toBeNull();
  });

  it("rechaza lo que no es una URL", () => {
    expect(urlDePagoValida("javascript:alert(1)")).toBeNull();
    expect(urlDePagoValida("//mercadopago.com.co/pagar")).toBeNull();
    expect(urlDePagoValida("")).toBeNull();
    expect(urlDePagoValida(undefined)).toBeNull();
    expect(urlDePagoValida(42)).toBeNull();
  });
});
