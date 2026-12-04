import { describe, expect, it } from "vitest";
import { MAXIMO_MASIVA, validarAccionMasiva } from "./validar";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function datos(accion: string, ids: string[]) {
  const formulario = new FormData();
  formulario.set("accion", accion);
  for (const id of ids) formulario.append("id", id);
  return formulario;
}

describe("validarAccionMasiva", () => {
  it("acepta las cuatro acciones y quita ids repetidos", () => {
    for (const accion of ["publicar", "ocultar", "agotar", "disponer"]) {
      expect(validarAccionMasiva(datos(accion, [uuid(1), uuid(1), uuid(2)]))).toEqual({
        accion,
        ids: [uuid(1), uuid(2)],
      });
    }
  });

  it("rechaza una acción desconocida o sin ids", () => {
    expect(validarAccionMasiva(datos("borrar", [uuid(1)]))).toBeNull();
    expect(validarAccionMasiva(datos("publicar", []))).toBeNull();
  });

  it("rechaza todo si un id no es uuid", () => {
    expect(validarAccionMasiva(datos("publicar", [uuid(1), "1 or 1=1"]))).toBeNull();
  });

  it("admite hasta 100 productos", () => {
    const ids = Array.from({ length: MAXIMO_MASIVA + 1 }, (_, i) => uuid(i));
    expect(validarAccionMasiva(datos("ocultar", ids.slice(0, MAXIMO_MASIVA)))?.ids).toHaveLength(100);
    expect(validarAccionMasiva(datos("ocultar", ids))).toBeNull();
  });
});
