import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

// "server-only" lanza un error fuera de un componente de servidor.
vi.mock("server-only", () => ({}));
import {
  correoAlertaDesactivacionesRetenidas,
  correoAlertaPedidoRibi,
} from "../correo/plantillas.ts";
import { detalleDeSincronizacion } from "../precios/detalle.ts";
import { sincronizarConRegistro } from "../precios/registro.ts";
import { calcularSincronizacion, datosParaAplicar } from "../precios/sincronizacion.ts";
import { contarPedidosEnError } from "./avisos.ts";
import type { ClienteRibi } from "./cliente.ts";
import { leerParametros } from "./config.ts";
import { enviarConRegistro, marcarInterrumpidos } from "./envio-registro.ts";

const codigos = Array.from({ length: 20 }, (_, i) => `C${i}`);
const variantes = codigos.map((codigo_ribi) => ({
  codigo_ribi,
  precio_cop: 100,
  iva_porcentaje: 19,
  ribi_activa: codigo_ribi !== "C19",
}));
const precios = codigos.map((codigo) => ({ codigo, precio: 110 }));
// Las primeras "apagadas" vienen inactivas; C19 vuelve.
const ivas = (apagadas: number) =>
  codigos.map((codigo, i) => ({ codigo, iva: 19, activa: i >= apagadas }));

describe("freno de desactivaciones", () => {
  it("con el 10 % justo se desactivan", () => {
    const calculo = calcularSincronizacion(variantes, precios, ivas(2));
    expect(calculo.desactivacionesRetenidas).toEqual([]);
    expect(calculo.activas.filter((a) => !a.activa)).toHaveLength(2);
  });

  it("con más del 10 % se retienen, y lo demás se aplica", () => {
    const calculo = calcularSincronizacion(variantes, precios, ivas(3));
    expect(calculo.desactivacionesRetenidas).toEqual(["C0", "C1", "C2"]);
    const datos = datosParaAplicar(calculo, "id", "cron");
    expect(datos.activas).toEqual([{ codigo_ribi: "C19", activa: true }]);
    expect(datos.precios).toHaveLength(20);

    const fichas = new Map([["C0", { producto: "Cloro", detalle: "Galón", precio: 100 }]]);
    const detalle = detalleDeSincronizacion(calculo, fichas);
    expect(detalle.desactivan).toEqual([]);
    expect(detalle.reactivan).toMatchObject([{ codigo: "C19" }]);
    expect(detalle.desactivacionesRetenidas).toContainEqual({
      codigo: "C0",
      producto: "Cloro",
      detalle: "Galón",
    });
  });

  // Una sola variante, que Ribi reporta inactiva: es el 100 %.
  function base() {
    const pasos: unknown[] = [];
    const from = (tabla: string) => {
      if (tabla === "variantes") {
        return {
          select: () => ({
            order: () => ({
              range: async () => ({
                data: [
                  {
                    id: "v1",
                    codigo_ribi: "A",
                    precio_cop: 100,
                    iva_porcentaje: 19,
                    ribi_activa: true,
                    presentacion: "Galón",
                    aroma: null,
                    productos: { nombre: "Cloro" },
                  },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      return {
        insert: (filas: unknown) => {
          if (tabla === "ribi_desactivaciones_retenidas") pasos.push(["retiene", filas]);
          return {
            error: null,
            select: () => ({ single: async () => ({ data: { id: "s1" }, error: null }) }),
          };
        },
        delete: () => ({
          not: async () => {
            pasos.push("vacia");
            return { error: null };
          },
        }),
        update: () => ({ eq: async () => ({ error: null }) }),
      };
    };
    const rpc = vi.fn(async () => {
      pasos.push("aplica");
      return { error: null };
    });
    return { supabase: { from, rpc } as unknown as SupabaseClient, pasos };
  }
  const ribi = () => ({
    get: async () => [{ idReferencia: "A", precioVenta1: 100, iva: 19, estado: false }],
  });
  const comun = { ribi, lista: () => 1, origen: "cron" as const };

  it("al aplicar guarda la lista antes de los precios", async () => {
    const db = base();
    await sincronizarConRegistro({ ...comun, supabase: db.supabase, modo: "aplicacion" });
    expect(db.pasos).toEqual(["vacia", ["retiene", [{ variante_id: "v1" }]], "aplica"]);
  });

  it("la simulación no guarda nada", async () => {
    const db = base();
    await sincronizarConRegistro({ ...comun, supabase: db.supabase, modo: "simulacion" });
    expect(db.pasos).toEqual([]);
  });
});

describe("envíos interrumpidos", () => {
  it("pasa a error solo lo que lleva más de 10 minutos enviando", async () => {
    const filtros: unknown[][] = [];
    let cambios: Record<string, unknown> = {};
    const consulta = {
      eq: (...a: unknown[]) => (filtros.push(["eq", ...a]), consulta),
      lt: (...a: unknown[]) => (filtros.push(["lt", ...a]), consulta),
      select: async () => ({ data: [{ numero: "AQ-1" }], error: null }),
    };
    const supabase = {
      from: () => ({ update: (v: Record<string, unknown>) => ((cambios = v), consulta) }),
    } as unknown as SupabaseClient;

    const ahora = Date.parse("2026-12-04T12:00:00Z");
    expect(await marcarInterrumpidos(supabase, ahora)).toEqual(["AQ-1"]);
    expect(cambios).toMatchObject({ ribi_estado: "error", ribi_ultimo_error: "INTERRUMPIDO" });
    expect(filtros).toEqual([
      ["eq", "ribi_estado", "enviando"],
      ["lt", "ribi_actualizado_en", "2026-12-04T11:50:00.000Z"],
    ]);
  });

  it("no se reenvía sin confirmar que se revisó en Ribi", async () => {
    const update = vi.fn();
    const supabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { ribi_ultimo_error: "INTERRUMPIDO", pedido_items: [] },
              error: null,
            }),
          }),
        }),
        update,
      }),
    } as unknown as SupabaseClient;
    const api = vi.fn<() => ClienteRibi>();
    const r = await enviarConRegistro({
      supabase,
      numero: "AQ-1",
      desde: "error",
      api,
      parametros: () => leerParametros({}),
    });
    expect(r).toEqual({ codigo: "FALTA_REVISAR", enError: false });
    expect(update).not.toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
  });
});

describe("correos", () => {
  it("el de pedido en error dice cuántos hay", async () => {
    const eq = vi.fn(async () => ({ count: 3, error: null }));
    const supabase = {
      from: () => ({ select: () => ({ eq }) }),
    } as unknown as SupabaseClient;
    const enError = await contarPedidosEnError(supabase);
    const correo = (n: number | null) =>
      correoAlertaPedidoRibi({ numero: "AQ-1", codigo: "RED", enError: n, enlace: null }).texto;
    expect(correo(enError)).toContain("Pedidos en error en este momento: 3");
    expect(correo(null)).not.toContain("en este momento");
  });

  it("el de retenidas dice que los precios sí se aplicaron", () => {
    const { texto } = correoAlertaDesactivacionesRetenidas({ cantidad: 12, enlace: null });
    expect(texto).toContain("12 presentaciones");
    expect(texto).toContain("sí se aplicaron");
  });
});
