import { describe, expect, it, vi } from "vitest";

// "server-only" lanza un error fuera de un componente de servidor.
vi.mock("server-only", () => ({}));
import { descargarIvas, descargarPrecios } from "../ribi/precios.ts";
import { autorizadoCron } from "./cron.ts";
import {
  calcularSincronizacion,
  correrSincronizacion,
  datosParaAplicar,
} from "./sincronizacion.ts";

const variante = (
  codigo_ribi: string,
  precio_cop: number | null,
  iva_porcentaje: number | null = 19,
) => ({ codigo_ribi, precio_cop, iva_porcentaje });
const descargarIvasFalsos = async () => [{ codigo: "A", iva: 19, activa: true }];
const precio = (codigo: string, valor: number | null) => ({ codigo, precio: valor });

const pagina = (desde: number, cuantas: number) =>
  Array.from({ length: cuantas }, (_, i) => ({
    idReferencia: `R${desde + i}`,
    precioVenta1: 1,
    precioVenta2: 2,
  }));

describe("descargarPrecios", () => {
  it("pide páginas de 100 hasta que una trae menos, con la lista indicada", async () => {
    const get = vi.fn().mockResolvedValueOnce(pagina(0, 100)).mockResolvedValueOnce(pagina(100, 3));
    const precios = await descargarPrecios({ get }, 2);
    expect(precios).toHaveLength(103);
    expect(precios[0]).toEqual({ codigo: "R0", precio: 2 });
    expect(get).toHaveBeenLastCalledWith("/api/ListasPrecios", { pagina: 2, tamanoPagina: 100 });
  });

  it("si al llegar a 50 páginas no ha terminado, falla", async () => {
    const get = vi.fn().mockResolvedValue(pagina(0, 100));
    await expect(descargarPrecios({ get }, 1)).rejects.toMatchObject({
      code: "DEMASIADAS_PAGINAS",
    });
    expect(get).toHaveBeenCalledTimes(50);
  });
});

describe("descargarIvas", () => {
  it("lee el IVA de /api/Referencias", async () => {
    const get = vi.fn().mockResolvedValue([
      { idReferencia: "R1", iva: 19 },
      { idReferencia: "R2", iva: 5, estado: false },
    ]);
    expect(await descargarIvas({ get })).toEqual([
      { codigo: "R1", iva: 19, activa: true },
      { codigo: "R2", iva: 5, activa: false },
    ]);
    expect(get).toHaveBeenCalledWith("/api/Referencias", { pagina: 1, tamanoPagina: 100 });
  });
});

describe("IVA", () => {
  const calculo = calcularSincronizacion(
    [
      variante("IGUAL", 100, 19),
      variante("NUEVO", 100, null),
      variante("RETENIDO", 100, 19),
      variante("SIN", 100, 19),
      variante("OCHO", 100, 19),
      variante("CASI", 100, 19),
      variante("FUERA", 100, null),
    ],
    [precio("IGUAL", 100), precio("RETENIDO", 500)],
    [
      { codigo: "IGUAL", iva: 19, activa: true },
      { codigo: "NUEVO", iva: 0, activa: true },
      { codigo: "RETENIDO", iva: 5, activa: true },
      { codigo: "SIN", iva: null, activa: true },
      { codigo: "OCHO", iva: 8, activa: true },
      { codigo: "CASI", iva: 19.001, activa: true },
      { codigo: "FUERA", iva: 101, activa: true },
    ],
  );

  it("cambia solo lo distinto, aunque el precio se retenga o no venga", () => {
    expect(calculo.ivas).toEqual([
      { codigo_ribi: "NUEVO", anterior: null, nuevo: 0 },
      { codigo_ribi: "RETENIDO", anterior: 19, nuevo: 5 },
    ]);
    expect(datosParaAplicar(calculo, "id", "cron").ivas).toEqual([
      { codigo_ribi: "NUEVO", iva: 0 },
      { codigo_ribi: "RETENIDO", iva: 5 },
    ]);
  });

  it("solo acepta 0, 5 o 19: lo demás se reporta y no cambia la web", () => {
    expect(calculo.sinIva).toEqual(["SIN", "OCHO", "CASI", "FUERA"]);
    const cambiados = calculo.ivas.map((i) => i.codigo_ribi);
    for (const codigo of calculo.sinIva) expect(cambiados).not.toContain(codigo);
  });
});

describe("correrSincronizacion", () => {
  const leerVariantes = async () => [variante("A", 100)];
  const descargarIvas = descargarIvasFalsos;

  it("todo o nada: si una página falla no se aplica", async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce(pagina(0, 100))
      .mockRejectedValueOnce(new Error("caída"));
    const aplicar = vi.fn();
    await expect(
      correrSincronizacion(
        { descargar: () => descargarPrecios({ get }, 1), descargarIvas, leerVariantes, aplicar },
        "aplicacion",
      ),
    ).rejects.toThrow("caída");
    expect(aplicar).not.toHaveBeenCalled();
  });

  it("una lista vacía no deja el catálogo sin precios", async () => {
    const aplicar = vi.fn();
    await expect(
      correrSincronizacion(
        { descargar: async () => [], descargarIvas, leerVariantes, aplicar },
        "aplicacion",
      ),
    ).rejects.toMatchObject({ code: "LISTA_VACIA" });
    expect(aplicar).not.toHaveBeenCalled();
  });

  it("solo aplica en modo aplicación", async () => {
    const aplicar = vi.fn();
    const pasos = {
      descargar: async () => [precio("A", 110)],
      descargarIvas,
      leerVariantes,
      aplicar,
    };
    await correrSincronizacion(pasos, "simulacion");
    expect(aplicar).not.toHaveBeenCalled();
    await correrSincronizacion(pasos, "aplicacion");
    expect(aplicar).toHaveBeenCalledOnce();
  });
});

describe("calcularSincronizacion", () => {
  const calculo = calcularSincronizacion(
    [
      variante("CERO", 100),
      variante("NULO", null),
      variante("IGUAL", 100),
      variante("LIMITE", 100),
      variante("SUBE", 100),
      variante("BAJA", 100),
      variante("NUEVO", null),
      variante("FALTA", 100),
      variante("DECIMAL", 100),
    ],
    [
      precio("CERO", 0),
      precio("NULO", null),
      precio("igual ", 100),
      precio("LIMITE", 150),
      precio("SUBE", 151),
      precio("BAJA", 49),
      precio("NUEVO", 5000),
      precio("DECIMAL", 100.5),
      precio("SOLO_EN_RIBI", 1),
    ],
    // Todas existen y están activas en Referencias.
    ["CERO", "NULO", "IGUAL", "LIMITE", "SUBE", "BAJA", "NUEVO", "FALTA", "DECIMAL"].map(
      (codigo) => ({ codigo, iva: 19, activa: true }),
    ),
  );

  it("el precio en 0 o nulo deja la variante sin precio", () => {
    expect(calculo.cambios).toContainEqual({ codigo_ribi: "CERO", anterior: 100, nuevo: null });
    expect(calculo.sinPrecio).toEqual(["CERO", "NULO"]);
    expect(calculo.sinCambio).toEqual(["NULO", "IGUAL"]);
  });

  it("retiene los cambios de más del 50 %", () => {
    expect(calculo.retenidos.map((r) => r.codigo_ribi)).toEqual(["SUBE", "BAJA"]);
    expect(calculo.cambios.map((c) => c.codigo_ribi)).toEqual(["CERO", "LIMITE", "NUEVO"]);
  });

  it("reporta los códigos que no vienen y los precios no válidos", () => {
    expect(calculo.faltantes).toEqual(["FALTA"]);
    expect(calculo.invalidos).toEqual(["DECIMAL"]);
  });

  it("a la base no le manda faltantes ni inválidos", () => {
    const datos = datosParaAplicar(calculo, "id", "cron");
    const enviados = JSON.stringify(datos);
    expect(enviados).not.toContain("FALTA");
    expect(enviados).not.toContain("DECIMAL");
    expect(datos.retenidos).toEqual([
      { codigo_ribi: "SUBE", precio: 151 },
      { codigo_ribi: "BAJA", precio: 49 },
    ]);
    expect(datos.sin_precio).toBe(2);
  });
});

describe("todo o nada con el IVA", () => {
  it("si falla la descarga del IVA no se aplica ningún precio", async () => {
    const aplicar = vi.fn();
    await expect(
      correrSincronizacion(
        {
          descargar: async () => [precio("A", 110)],
          descargarIvas: async () => {
            throw new Error("caída");
          },
          leerVariantes: async () => [variante("A", 100)],
          aplicar,
        },
        "aplicacion",
      ),
    ).rejects.toThrow("caída");
    expect(aplicar).not.toHaveBeenCalled();
  });
});

describe("autorizadoCron", () => {
  it("solo acepta Bearer con el secreto", () => {
    expect(autorizadoCron("Bearer abc", "abc")).toBe(true);
    expect(autorizadoCron("Bearer abd", "abc")).toBe(false);
    expect(autorizadoCron("abc", "abc")).toBe(false);
    expect(autorizadoCron(null, "abc")).toBe(false);
    expect(autorizadoCron("Bearer ", "")).toBe(false);
    expect(autorizadoCron("Bearer undefined", undefined)).toBe(false);
  });
});
