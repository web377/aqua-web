import { describe, expect, it } from "vitest";
import {
  accionesPqr,
  leerFiltrosPqr,
  leerRespuesta,
  mensajeDeErrorPqr,
} from "./estado-pqr";

describe("transiciones de PQR", () => {
  it("una recibida se puede responder o pasar a trámite", () => {
    expect(accionesPqr("recibida")).toEqual(["responder", "tramitar"]);
  });

  it("en trámite solo se puede responder", () => {
    expect(accionesPqr("en_tramite")).toEqual(["responder"]);
  });

  it("solo se cierra una respondida", () => {
    expect(accionesPqr("respondida")).toEqual(["cerrar"]);
  });

  it("una cerrada no se reabre", () => {
    expect(accionesPqr("cerrada")).toEqual([]);
  });

  it("TRANSICION_INVALIDA pide recargar y lo demás es genérico", () => {
    expect(mensajeDeErrorPqr({ message: "TRANSICION_INVALIDA" })).toContain("Recarga");
    expect(mensajeDeErrorPqr({ message: "fila de a@b.co" })).not.toContain("a@b.co");
  });
});

describe("leerRespuesta", () => {
  it("recorta y limita a 2000 caracteres", () => {
    expect(leerRespuesta("   ")).toBeNull();
    expect(leerRespuesta(" listo ")).toBe("listo");
    expect(leerRespuesta("a".repeat(2000))).toHaveLength(2000);
    expect(leerRespuesta("a".repeat(2001))).toBe(false);
  });
});

describe("leerFiltrosPqr", () => {
  it("en la URL solo acepta un radicado completo", () => {
    expect(leerFiltrosPqr({ q: "pqr-2026-000001" }).q).toBe("PQR-2026-000001");
    for (const q of ["12345678", "persona@ejemplo.co", "PQR-2026-1"]) {
      expect(leerFiltrosPqr({ q }).q).toBe("");
    }
  });

  it("los valores inválidos caen a los de defecto", () => {
    expect(leerFiltrosPqr({ pestana: "otra", pagina: "0" })).toEqual({
      pestana: "recibidas",
      q: "",
      pagina: 1,
    });
  });
});
