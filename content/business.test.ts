import { afterEach, describe, expect, it, vi } from "vitest";
import { business, whatsappUrl, yearsInBusiness } from "./business";

describe("whatsappUrl", () => {
  it("arma el enlace sin texto", () => {
    expect(whatsappUrl()).toBe("https://wa.me/573108001268");
  });

  it("codifica el texto", () => {
    expect(whatsappUrl("Hola, ¿tienen cloro?")).toBe(
      `https://wa.me/573108001268?text=${encodeURIComponent("Hola, ¿tienen cloro?")}`,
    );
  });

  it("ignora un texto vacío", () => {
    expect(whatsappUrl("")).toBe("https://wa.me/573108001268");
  });
});

describe("yearsInBusiness", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("es el año actual menos el año de fundación", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
    expect(yearsInBusiness()).toBe(2026 - business.foundedYear);
  });

  it("cambia al cambiar el año", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2031-06-15T12:00:00Z"));
    expect(yearsInBusiness()).toBe(2031 - business.foundedYear);
  });
});
