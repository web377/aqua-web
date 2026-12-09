import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

// "server-only" lanza un error fuera de un componente de servidor.
vi.mock("server-only", () => ({}));
import { slugificar, slugLibre, validarAlta } from "../admin/agregar-ribi.ts";
import {
  correoAlertaPedidoRibi,
  correoAlertaSincronizacionAtrasada,
} from "../correo/plantillas.ts";
import { atrasoDeSincronizacion, avisarUnaVezAlDia } from "./avisos.ts";
import type { ClienteRibi } from "./cliente.ts";
import { leerParametros } from "./config.ts";
import { verificarPedido } from "./envio.ts";
import { enviarConRegistro } from "./envio-registro.ts";
import { ErrorRibi } from "./envoltura.ts";
import { consultarReferenciaRibi } from "./referencia.ts";

const noExiste = () => new ErrorRibi("NOT_FOUND", "no", [], "no_reintentable", 404);

describe("consultarReferenciaRibi", () => {
  const ribi = (detalle: unknown, precios: unknown) => ({
    get: vi.fn(async (ruta: string) => {
      const dato = ruta.startsWith("/api/Referencias/") ? detalle : precios;
      if (dato instanceof Error) throw dato;
      return dato;
    }),
  });
  const detalle = { idReferencia: "AB 1", referencia: " Cloro ", iva: 19, estado: true };

  it("devuelve nombre, precio de la lista e IVA, con el código escapado", async () => {
    const api = ribi(detalle, { precioVenta1: 1, precioVenta2: 5000 });
    expect(await consultarReferenciaRibi(api, "AB/1", 2)).toEqual({
      ok: true,
      referencia: { codigo: "AB 1", nombre: "Cloro", precio: 5000, iva: 19 },
    });
    expect(api.get.mock.calls.map((c) => c[0])).toEqual([
      "/api/Referencias/AB%2F1",
      "/api/ListasPrecios/AB%2F1",
    ]);
  });

  it("no deja continuar si no existe, está inactiva o no tiene precio", async () => {
    const motivo = async (d: unknown, p: unknown) =>
      consultarReferenciaRibi(ribi(d, p), "X", 1);
    expect(await motivo(noExiste(), null)).toEqual({ ok: false, motivo: "NO_EXISTE" });
    expect(await motivo({ ...detalle, estado: false }, null)).toEqual({
      ok: false,
      motivo: "INACTIVA",
    });
    for (const precios of [noExiste(), { precioVenta1: 0 }, { precioVenta1: 10.5 }]) {
      expect(await motivo(detalle, precios)).toEqual({ ok: false, motivo: "SIN_PRECIO" });
    }
  });

  it("un IVA raro queda en null y una caída se propaga", async () => {
    const r = await consultarReferenciaRibi(
      ribi({ ...detalle, iva: 8 }, { precioVenta1: 10 }),
      "X",
      1,
    );
    expect(r).toMatchObject({ referencia: { iva: null } });
    await expect(
      consultarReferenciaRibi(ribi(new ErrorRibi("TIMEOUT", "x"), null), "X", 1),
    ).rejects.toMatchObject({ code: "TIMEOUT" });
  });
});

describe("agregar desde Ribi", () => {
  const form = (campos: Record<string, string>) => {
    const datos = new FormData();
    for (const [k, v] of Object.entries(campos)) datos.set(k, v);
    return datos;
  };
  const linea = "11111111-1111-4111-8111-111111111111";

  it("pide los campos de cada destino", () => {
    expect(validarAlta(form({ codigo: "A", destino: "nuevo" }))).toMatchObject({
      ok: false,
      errores: { linea: expect.any(String), nombre: expect.any(String), presentacion: expect.any(String) },
    });
    expect(
      validarAlta(form({ codigo: "A", destino: "existente", presentacion: "Galón" })),
    ).toMatchObject({ ok: false, errores: { producto: expect.any(String) } });
    expect(
      validarAlta(
        form({ codigo: " A ", destino: "nuevo", linea, nombre: " Cloro ", presentacion: "Galón" }),
      ),
    ).toEqual({
      ok: true,
      alta: {
        codigo: "A",
        destino: "nuevo",
        linea,
        nombre: "Cloro",
        descripcion: null,
        presentacion: "Galón",
        aroma: null,
      },
    });
  });

  it("arma un slug libre", () => {
    expect(slugificar("Jabón líquido 500 ml")).toBe("jabon-liquido-500-ml");
    expect(slugificar("¡!")).toBe("producto");
    expect(slugLibre("cloro", ["cloro", "cloro-2", "clorox"])).toBe("cloro-3");
  });
});

describe("verificarPedido", () => {
  it("compara el total al peso y no pone el número en los logs", async () => {
    const get = vi.fn().mockResolvedValue({ total: 1000.4 });
    await verificarPedido({ get }, "P-1", 1000, 1);
    expect(get).toHaveBeenCalledWith("/api/Pedidos/P-1", undefined, "/api/Pedidos/{numero}");
  });

  it("falla si el total no coincide o no viene", async () => {
    await expect(
      verificarPedido({ get: async () => ({ total: 997 }) }, "P", 1000, 1),
    ).rejects.toMatchObject({ code: "TOTAL_DIFERENTE" });
    await expect(verificarPedido({ get: async () => ({}) }, "P", 1000, 1)).rejects.toMatchObject({
      code: "RESPUESTA_INVALIDA",
    });
  });

  it("acepta los casos reales de redondeo de Ribi", async () => {
    await expect(
      verificarPedido({ get: async () => ({ total: 9199.99 }) }, "P", 9200, 4),
    ).resolves.toBeUndefined();
    await expect(
      verificarPedido({ get: async () => ({ total: 46300.04 }) }, "P", 46300, 12),
    ).resolves.toBeUndefined();
  });

  it("la tolerancia crece con las unidades del pedido", async () => {
    // 300 unidades: hasta 1 + 3 = 4 pesos.
    await expect(
      verificarPedido({ get: async () => ({ total: 100002 }) }, "P", 100000, 300),
    ).resolves.toBeUndefined();
    await expect(
      verificarPedido({ get: async () => ({ total: 100500 }) }, "P", 100000, 300),
    ).rejects.toMatchObject({ code: "TOTAL_DIFERENTE" });
    // La misma diferencia de 2 pesos con 1 unidad (tolerancia 1,01) falla.
    await expect(
      verificarPedido({ get: async () => ({ total: 1002 }) }, "P", 1000, 1),
    ).rejects.toMatchObject({ code: "TOTAL_DIFERENTE" });
  });
});

describe("enviarConRegistro", () => {
  const pedido = {
    numero: "AQ-1",
    tipo_documento: "CC",
    numero_documento: "123",
    nombre: "Nombre Prueba",
    email: "prueba@example.com",
    telefono: "3000000000",
    metodo_entrega: "domicilio_villavicencio",
    id_departamento_ribi: "50",
    id_ciudad_ribi: "001",
    direccion: "Calle 1",
    domicilio_cop: 0,
    total_cop: 1000,
    ribi_intentos: 0,
    pedido_items: [
      { codigo_ribi: "A", cantidad: 1, precio_unitario_cop: 1000, iva_porcentaje: 19 },
    ],
  };

  function base(tomadas = 1) {
    const cambios: Record<string, unknown>[] = [];
    const filtros: [string, string, unknown][] = [];
    const from = () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: pedido, error: null }) }) }),
      update: (valores: Record<string, unknown>) => {
        cambios.push(valores);
        const consulta = {
          eq: (columna: string, valor: unknown) => {
            filtros.push(["eq", columna, valor]);
            return consulta;
          },
          is: (columna: string, valor: unknown) => {
            filtros.push(["is", columna, valor]);
            return consulta;
          },
          select: async () => ({ data: Array(tomadas).fill({}), error: null }),
          then: (listo: (r: { error: null }) => void) => listo({ error: null }),
        };
        return consulta;
      },
    });
    return { supabase: { from } as unknown as SupabaseClient, cambios, filtros };
  }

  const api = (get: (ruta: string) => Promise<unknown>) => {
    const post = vi.fn(async () => ({ numero: "R-9" }));
    return {
      post,
      cliente: () =>
        ({ get, post, idUsuario: async () => "u" }) as unknown as ClienteRibi,
    };
  };
  // El cliente de Ribi ya existe; lo demás es la consulta del pedido.
  const conTotal = (total: unknown) => async (ruta: string) => {
    if (ruta.startsWith("/api/Clientes/")) return { idCliente: "123" };
    if (total instanceof Error) throw total;
    return { total };
  };
  const parametros = () =>
    leerParametros({
      RIBI_BODEGA: "002",
      RIBI_VENDEDOR: "07",
      RIBI_CENTRO_COSTO: "01",
      RIBI_VALOR_INCLUYE_IVA: "true",
    });
  const correr = (db: ReturnType<typeof base>, total: unknown, desde: "pendiente" | "error") => {
    const ribi = api(conTotal(total));
    return {
      ribi,
      resultado: enviarConRegistro({
        supabase: db.supabase,
        numero: "AQ-1",
        desde,
        api: ribi.cliente,
        parametros,
      }),
    };
  };

  it("envía, guarda el número antes de verificar y marca enviado", async () => {
    const db = base();
    const { resultado } = correr(db, 1000, "pendiente");
    expect(await resultado).toEqual({ codigo: null, enError: false });
    expect(db.cambios[1]).toMatchObject({ ribi_numero: "R-9" });
    expect(db.cambios.at(-1)).toMatchObject({ ribi_estado: "enviado", ribi_numero: "R-9" });
    expect(db.filtros).toContainEqual(["eq", "ribi_estado", "pendiente"]);
  });

  it("si el total no coincide queda en error con el número", async () => {
    const db = base();
    expect(await correr(db, 900, "pendiente").resultado).toEqual({
      codigo: "TOTAL_DIFERENTE",
      enError: true,
    });
    expect(db.cambios.at(-1)).toMatchObject({ ribi_estado: "error", ribi_numero: "R-9" });
  });

  it("si falla la consulta se distingue de un fallo al crear", async () => {
    const r = await correr(base(), new ErrorRibi("RED", "x", [], "reintentable"), "pendiente")
      .resultado;
    expect(r.codigo).toBe("RED (reintentable) al verificar");
  });

  it("el reenvío solo toma pedidos en error y sin número de Ribi", async () => {
    const db = base(0);
    const { ribi, resultado } = correr(db, 1000, "error");
    expect(await resultado).toEqual({ codigo: "NO_PENDIENTE", enError: false });
    expect(db.filtros).toContainEqual(["eq", "ribi_estado", "error"]);
    expect(db.filtros).toContainEqual(["is", "ribi_numero", null]);
    expect(ribi.post).not.toHaveBeenCalled();
  });
});

describe("avisos", () => {
  // Tabla ribi_avisos en memoria, con lo que usa la reserva.
  function tabla() {
    const filas = new Map<string, string>();
    const from = () => ({
      upsert: ({ tipo, enviado_en }: { tipo: string; enviado_en: string }) => ({
        select: async () => {
          if (filas.has(tipo)) return { data: [], error: null };
          filas.set(tipo, enviado_en);
          return { data: [{ tipo }], error: null };
        },
      }),
      update: ({ enviado_en }: { enviado_en: string }) => ({
        eq: (_: string, tipo: string) => ({
          lte: (__: string, limite: string) => ({
            select: async () => {
              if (filas.get(tipo)! > limite) return { data: [], error: null };
              filas.set(tipo, enviado_en);
              return { data: [{ tipo }], error: null };
            },
          }),
        }),
      }),
      delete: () => ({
        eq: async (_: string, tipo: string) => {
          filas.delete(tipo);
          return { error: null };
        },
      }),
    });
    return { from } as unknown as SupabaseClient;
  }
  const hora = 60 * 60_000;
  const ahora = Date.parse("2026-12-04T12:00:00Z");

  it("máximo un correo por tipo cada 24 horas", async () => {
    const db = tabla();
    const enviar = vi.fn(async () => true);
    expect(await avisarUnaVezAlDia(db, "pedido_error", enviar, ahora)).toBe(true);
    expect(await avisarUnaVezAlDia(db, "pedido_error", enviar, ahora + 23 * hora)).toBe(false);
    expect(await avisarUnaVezAlDia(db, "sincronizacion_fallida", enviar, ahora)).toBe(true);
    expect(await avisarUnaVezAlDia(db, "pedido_error", enviar, ahora + 24 * hora)).toBe(true);
    expect(enviar).toHaveBeenCalledTimes(3);
  });

  it("si el correo no sale, no cuenta como enviado", async () => {
    const db = tabla();
    expect(await avisarUnaVezAlDia(db, "pedido_error", async () => false, ahora)).toBe(false);
    expect(await avisarUnaVezAlDia(db, "pedido_error", async () => true, ahora + hora)).toBe(true);
  });

  // Primera consulta: última exitosa. Segunda: primer intento.
  function sincronizaciones(...respuestas: (string | null)[]) {
    const from = () => {
      const inicio = respuestas.shift();
      const consulta = {
        select: () => consulta,
        eq: () => consulta,
        order: () => consulta,
        limit: () => consulta,
        maybeSingle: async () => ({ data: inicio ? { inicio } : null, error: null }),
      };
      return consulta;
    };
    return { from } as unknown as SupabaseClient;
  }
  const hace = (horas: number) => new Date(ahora - horas * hora).toISOString();

  it("hay atraso solo con más de 26 horas sin una exitosa", async () => {
    expect(await atrasoDeSincronizacion(sincronizaciones(hace(26)), ahora)).toBeUndefined();
    expect(await atrasoDeSincronizacion(sincronizaciones(hace(27)), ahora)).toEqual({
      ultimaExitosa: hace(27),
    });
    expect(await atrasoDeSincronizacion(sincronizaciones(null, hace(48)), ahora)).toEqual({
      ultimaExitosa: null,
    });
    expect(await atrasoDeSincronizacion(sincronizaciones(null, null), ahora)).toBeUndefined();
  });

  it("las alertas llevan el pedido y el código, sin datos del cliente", () => {
    const pedidoRibi = correoAlertaPedidoRibi({
      numero: "AQ-1",
      codigo: "TOTAL_DIFERENTE",
      enError: 1,
      enlace: null,
    });
    expect(pedidoRibi.texto).toContain("AQ-1");
    expect(pedidoRibi.texto).toContain("TOTAL_DIFERENTE");
    expect(
      correoAlertaSincronizacionAtrasada({ ultimaExitosa: null, enlace: null }).texto,
    ).toContain("26 horas");
  });
});
