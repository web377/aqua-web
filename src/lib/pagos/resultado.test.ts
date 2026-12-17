import { describe, expect, it } from "vitest";
import {
  consultaDeRespuesta,
  ESPERA_MAXIMA_SEGUNDOS,
  INTERVALO_REVISION_SEGUNDOS,
  siguienteAccion,
} from "./resultado.ts";

describe("siguienteAccion", () => {
  it("verificando: reintenta cada 15 s", () => {
    expect(siguienteAccion({ tipo: "estado", estado: "verificando" }, 0)).toEqual({
      accion: "reintentar",
      enSegundos: INTERVALO_REVISION_SEGUNDOS,
    });
    expect(INTERVALO_REVISION_SEGUNDOS).toBe(15);
  });

  it("los estados finales dejan de consultar", () => {
    for (const estado of ["aprobado", "rechazado", "no_completado"] as const) {
      expect(siguienteAccion({ tipo: "estado", estado }, 30)).toEqual({ accion: "final", estado });
    }
    expect(siguienteAccion({ tipo: "no_encontrado" }, 5)).toEqual({
      accion: "final",
      estado: "no_encontrado",
    });
  });

  it("un error de red sigue reintentando con el mismo intervalo", () => {
    expect(siguienteAccion({ tipo: "error_de_red" }, 100)).toEqual({
      accion: "reintentar",
      enSegundos: 15,
    });
    expect(siguienteAccion(null, 0).accion).toBe("reintentar");
  });

  it("a los 60 minutos deja de consultar, justo en el borde", () => {
    const verificando = { tipo: "estado", estado: "verificando" } as const;
    expect(siguienteAccion(verificando, ESPERA_MAXIMA_SEGUNDOS - 1).accion).toBe("reintentar");
    expect(siguienteAccion(verificando, ESPERA_MAXIMA_SEGUNDOS)).toEqual({ accion: "rendirse" });
    expect(siguienteAccion({ tipo: "error_de_red" }, ESPERA_MAXIMA_SEGUNDOS).accion).toBe("rendirse");
  });

  it("un estado final gana aunque haya pasado la espera máxima", () => {
    expect(siguienteAccion({ tipo: "estado", estado: "aprobado" }, ESPERA_MAXIMA_SEGUNDOS + 60)).toEqual({
      accion: "final",
      estado: "aprobado",
    });
  });
});

describe("consultaDeRespuesta", () => {
  it("interpreta las respuestas de /api/pagos/estado", () => {
    expect(consultaDeRespuesta(200, { estado: "aprobado" })).toEqual({ tipo: "estado", estado: "aprobado" });
    expect(consultaDeRespuesta(200, { estado: "verificando" })).toEqual({
      tipo: "estado",
      estado: "verificando",
    });
    expect(consultaDeRespuesta(404, { error: "no_encontrado" })).toEqual({ tipo: "no_encontrado" });
  });

  it("todo lo demás cuenta como error de red", () => {
    expect(consultaDeRespuesta(500, null)).toEqual({ tipo: "error_de_red" });
    expect(consultaDeRespuesta(200, { estado: "raro" })).toEqual({ tipo: "error_de_red" });
    expect(consultaDeRespuesta(200, null)).toEqual({ tipo: "error_de_red" });
  });
});
