import { afterEach, describe, expect, it, vi } from "vitest";
import { datosEstructurados } from "./datos-estructurados";
import type { Producto, Variante } from "./tipos";

const variante: Variante = {
  codigo: "AC003",
  presentacion: "Galón",
  aroma: null,
  precioCop: 1000,
  disponible: true,
  orden: 0,
};

function producto(imagenPath: string | null): Producto {
  return {
    slug: "acido",
    nombre: "Ácido",
    descripcion: null,
    imagenPath,
    destacado: false,
    nuevo: false,
    ordenDestacado: 0,
    ordenNuevo: 0,
    linea: { slug: "quimicos", nombre: "Químicos" },
    variantes: [variante],
  };
}

describe("datosEstructurados: image", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("incluye la URL pública cuando hay foto", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ejemplo.supabase.co");
    expect(datosEstructurados(producto("id/foto.webp"), variante).image).toBe(
      "https://ejemplo.supabase.co/storage/v1/object/public/productos/id/foto.webp",
    );
  });

  it("sin foto no incluye image", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ejemplo.supabase.co");
    expect(datosEstructurados(producto(null), variante)).not.toHaveProperty("image");
  });
});
