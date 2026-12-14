import { describe, expect, it } from "vitest";
import {
  DURACION_MAXIMA_MS,
  INACTIVIDAD_MAXIMA_MS,
  leerActividad,
  momentoDeIngreso,
  sesionVencida,
} from "./vencimiento";

const ahora = Date.UTC(2026, 11, 14, 15, 0, 0);
const hace = (ms: number) => ahora - ms;
const vencida = (ultimaActividad: number | null, ingreso: number | null) =>
  sesionVencida({ ahora, ultimaActividad, ingreso });

describe("sesionVencida", () => {
  it("con actividad e ingreso recientes sigue vigente", () => {
    expect(vencida(hace(60_000), hace(3_600_000))).toBe(false);
  });

  it("inactividad: vence al cumplir los 120 minutos", () => {
    const ingreso = hace(3 * 3_600_000);
    expect(INACTIVIDAD_MAXIMA_MS).toBe(120 * 60 * 1000);
    expect(vencida(hace(INACTIVIDAD_MAXIMA_MS - 1), ingreso)).toBe(false);
    expect(vencida(hace(INACTIVIDAD_MAXIMA_MS), ingreso)).toBe(true);
    expect(vencida(hace(INACTIVIDAD_MAXIMA_MS + 1), ingreso)).toBe(true);
  });

  it("máximo: vence a las 12 horas del ingreso aunque haya actividad", () => {
    expect(vencida(ahora, hace(DURACION_MAXIMA_MS - 1))).toBe(false);
    expect(vencida(ahora, hace(DURACION_MAXIMA_MS))).toBe(true);
  });

  it("sin cookie o sin hora de ingreso está vencida", () => {
    expect(vencida(null, hace(60_000))).toBe(true);
    expect(vencida(ahora, null)).toBe(true);
  });

  it("tolera un desfase pequeño de reloj, pero no una actividad futura", () => {
    expect(vencida(ahora + 30_000, hace(60_000))).toBe(false);
    expect(vencida(ahora + 3_600_000, hace(60_000))).toBe(true);
  });
});

describe("leerActividad", () => {
  it("solo acepta una hora en milisegundos", () => {
    expect(leerActividad(String(ahora))).toBe(ahora);
    for (const valor of [undefined, "", "abc", "-1", "1.5", "1e12"]) {
      expect(leerActividad(valor)).toBeNull();
    }
  });
});

describe("momentoDeIngreso", () => {
  it("toma la hora del método password y la pasa a milisegundos", () => {
    expect(
      momentoDeIngreso([
        { method: "totp", timestamp: 9 },
        { method: "password", timestamp: 1_700_000_000 },
      ]),
    ).toBe(1_700_000_000_000);
  });

  it("es null sin método password o sin hora", () => {
    for (const amr of [undefined, [], [{ method: "otp", timestamp: 1 }], ["password"], [null]]) {
      expect(momentoDeIngreso(amr)).toBeNull();
    }
  });
});
