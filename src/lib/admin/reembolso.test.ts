import { describe, expect, it } from "vitest";
import {
  leerMontoCop,
  mensajeDeErrorDeReembolso,
  puedeRegistrarReembolso,
  saldoReembolsable,
  validarReembolso,
} from "./reembolso";

const base = { estado: "pagado", saldoCop: 100000, tipo: "total", monto: "", medio: "bold", nota: "" };

describe("validarReembolso", () => {
  it("total: ignora el monto y no pide uno", () => {
    expect(validarReembolso({ ...base, monto: "5" })).toEqual({
      ok: true,
      datos: { tipo: "total", montoCop: null, medio: "bold", nota: null },
    });
  });

  it("parcial dentro del saldo", () => {
    const r = validarReembolso({ ...base, tipo: "parcial", monto: "40.000", nota: "  producto dañado  " });
    expect(r).toEqual({
      ok: true,
      datos: { tipo: "parcial", montoCop: 40000, medio: "bold", nota: "producto dañado" },
    });
  });

  it("parcial igual o mayor al saldo: error en el monto", () => {
    for (const monto of ["100000", "100001"]) {
      const r = validarReembolso({ ...base, tipo: "parcial", monto });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errores.monto).toContain("menor a");
    }
  });

  it("parcial sin monto válido, con decimales o en cero", () => {
    for (const monto of ["", "abc", "1500,50", "0"]) {
      const r = validarReembolso({ ...base, tipo: "parcial", monto });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errores.monto).toBeTruthy();
    }
  });

  it("estado no permitido: ni pendiente ni cancelado", () => {
    for (const estado of ["pendiente_pago", "vencido", "cancelado"]) {
      const r = validarReembolso({ ...base, estado });
      expect(r).toEqual({ ok: false, errores: { general: "Este pedido ya no admite reembolsos." } });
    }
  });

  it("sin saldo: ya reembolsado", () => {
    const r = validarReembolso({ ...base, saldoCop: 0 });
    expect(r.ok).toBe(false);
  });

  it("tipo o medio desconocidos y nota larga", () => {
    const r = validarReembolso({ ...base, tipo: "otro", medio: "paypal", nota: "x".repeat(301) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["medio", "nota", "tipo"]);
  });
});

describe("saldo y botón", () => {
  it("el saldo nunca es negativo", () => {
    expect(saldoReembolsable(100000, 30000)).toBe(70000);
    expect(saldoReembolsable(100000, 120000)).toBe(0);
  });

  it("solo con estado permitido y saldo", () => {
    expect(puedeRegistrarReembolso("entregado", 1000)).toBe(true);
    expect(puedeRegistrarReembolso("pagado", 0)).toBe(false);
    expect(puedeRegistrarReembolso("pendiente_pago", 1000)).toBe(false);
  });
});

describe("leerMontoCop", () => {
  it("acepta dígitos y miles con punto", () => {
    expect(leerMontoCop("150000")).toBe(150000);
    expect(leerMontoCop("1.250.000")).toBe(1250000);
    expect(leerMontoCop(" 15 000 ")).toBe(15000);
    expect(leerMontoCop("1.5")).toBeNull();
    expect(leerMontoCop("-5")).toBeNull();
  });
});

describe("mensajeDeErrorDeReembolso", () => {
  it("traduce los códigos de la base", () => {
    expect(mensajeDeErrorDeReembolso({ message: "YA_REEMBOLSADO" })).toMatch(/reembolsado por completo/);
    expect(mensajeDeErrorDeReembolso({ message: "TRANSICION_INVALIDA" })).toMatch(/no admite/);
    expect(mensajeDeErrorDeReembolso({ message: "MONTO_INVALIDO" })).toMatch(/monto/);
    const generico = mensajeDeErrorDeReembolso({ message: "secreto@correo.test" });
    expect(generico).not.toContain("secreto");
  });
});
