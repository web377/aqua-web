import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { sincronizarConRegistro } from "./registro.ts";

// Supabase de mentira: solo lo que usa la sincronización.
function baseFalsa() {
  const actualizaciones: Record<string, unknown>[] = [];
  const rpc = vi.fn(async () => ({ error: null }));
  const from = (tabla: string) =>
    tabla === "variantes"
      ? {
          select: () => ({
            order: () => ({
              range: async () => ({
                data: [
                  {
                    codigo_ribi: "A",
                    precio_cop: 100,
                    iva_porcentaje: null,
                    presentacion: "Galón",
                    aroma: null,
                    productos: { nombre: "Cloro" },
                  },
                ],
                error: null,
              }),
            }),
          }),
        }
      : {
          delete: () => ({ not: async () => ({ error: null }) }),
          insert: () => ({
            select: () => ({ single: async () => ({ data: { id: "s1" }, error: null }) }),
          }),
          update: (cambios: Record<string, unknown>) => {
            actualizaciones.push(cambios);
            return { eq: async () => ({ error: null }) };
          },
        };
  return { supabase: { from, rpc } as unknown as SupabaseClient, rpc, actualizaciones };
}

// La misma fila sirve para precios y referencias.
const ribi = () => ({ get: async () => [{ idReferencia: "A", precioVenta1: 120, iva: 19 }] });
const base = { lista: () => 1, origen: "script" as const };

describe("sincronizarConRegistro", () => {
  it("al simular registra el resumen y no escribe precios", async () => {
    const db = baseFalsa();
    const r = await sincronizarConRegistro({ ...base, ...db, ribi, modo: "simulacion" });
    expect(r.ok).toBe(true);
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.actualizaciones).toMatchObject([{ estado: "exitosa", actualizados: 1 }]);
  });

  it("al aplicar escribe solo por aplicar_precios, con su origen", async () => {
    const db = baseFalsa();
    await sincronizarConRegistro({ ...base, ...db, ribi, modo: "aplicacion" });
    expect(db.rpc).toHaveBeenCalledExactlyOnceWith("aplicar_precios", {
      p: expect.objectContaining({
        origen: "script",
        sincronizacion_id: "s1",
        precios: [{ codigo_ribi: "A", precio: 120 }],
        ivas: [{ codigo_ribi: "A", iva: 19 }],
      }),
    });
    expect(db.actualizaciones).toEqual([]);
  });

  it("si Ribi falla registra el código y no aplica", async () => {
    const db = baseFalsa();
    const caido = () => ({
      get: async () => {
        throw Object.assign(new Error("x"), { code: "TIMEOUT" });
      },
    });
    const r = await sincronizarConRegistro({ ...base, ...db, ribi: caido, modo: "aplicacion" });
    expect(r).toEqual({ ok: false, codigo: "TIMEOUT" });
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.actualizaciones).toMatchObject([{ estado: "fallida", codigo_error: "TIMEOUT" }]);
  });
});
