import { describe, expect, it } from "vitest";
import { validarCatalogo } from "./catalogo.ts";

// Catálogo mínimo válido; cada prueba lo copia y rompe una sola regla.
function catalogoValido() {
  return {
    lineas: [
      { slug: "piscinas", nombre: "Piscinas", orden: 1 },
      { slug: "aseo", nombre: "Aseo", orden: 2 },
    ],
    productos: [
      {
        slug: "cloro",
        nombre: "Cloro",
        linea: "piscinas",
        descripcion: "Cloro para piscinas.",
        variantes: [
          {
            codigo: "PSC001",
            presentacion: "1 kg",
            aroma: null,
            disponible: true,
            nombreRibi: "CLORO 1 KG",
          },
          {
            codigo: "PSC002",
            presentacion: "5 kg",
            aroma: null,
            disponible: true,
            nombreRibi: "CLORO 5 KG",
          },
        ],
      },
      {
        slug: "jabon",
        nombre: "Jabón",
        linea: "aseo",
        descripcion: "Jabón líquido.",
        variantes: [
          {
            codigo: "ASE001",
            presentacion: "1 L",
            aroma: "Lavanda",
            disponible: false,
            nombreRibi: "JABON LAVANDA 1 L",
          },
        ],
      },
    ],
  };
}

function erroresDe(datos: unknown): string[] {
  const resultado = validarCatalogo(datos);
  if (resultado.ok) throw new Error("Se esperaba un catálogo inválido");
  return resultado.errores;
}

describe("validarCatalogo", () => {
  it("acepta un catálogo válido mínimo", () => {
    const resultado = validarCatalogo(catalogoValido());
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.catalogo.lineas).toHaveLength(2);
      expect(resultado.catalogo.productos).toHaveLength(2);
    }
  });

  it("acepta la misma presentación y aroma en productos distintos", () => {
    const datos = catalogoValido();
    datos.productos[1].variantes[0].presentacion = "1 kg";
    datos.productos[1].variantes[0].aroma = null;
    expect(validarCatalogo(datos).ok).toBe(true);
  });

  describe("estructura y tipos", () => {
    it("rechaza algo que no es un objeto", () => {
      expect(erroresDe(null)).toHaveLength(1);
      expect(erroresDe([])).toHaveLength(1);
      expect(erroresDe("texto")).toHaveLength(1);
    });

    it("exige los arreglos lineas y productos", () => {
      expect(erroresDe({})).toHaveLength(2);
    });

    it("revisa los tipos de los campos de una línea", () => {
      const datos = catalogoValido();
      datos.lineas[0].orden = 1.5;
      expect(erroresDe(datos).join("\n")).toContain('"orden"');
    });

    it("revisa los tipos de los campos de un producto", () => {
      const datos = catalogoValido();
      (datos.productos[0] as { nombre: unknown }).nombre = 42;
      expect(erroresDe(datos).join("\n")).toContain('"nombre"');
    });

    it("revisa los tipos de los campos de una variante", () => {
      const datos = catalogoValido();
      (datos.productos[0].variantes[0] as { disponible: unknown }).disponible =
        "si";
      expect(erroresDe(datos).join("\n")).toContain('"disponible"');
    });

    it("no acepta un aroma vacío ni ausente", () => {
      const datos = catalogoValido();
      datos.productos[1].variantes[0].aroma = "  ";
      expect(erroresDe(datos).join("\n")).toContain('"aroma"');

      const sinAroma = catalogoValido();
      delete (sinAroma.productos[0].variantes[0] as { aroma?: unknown }).aroma;
      expect(erroresDe(sinAroma).join("\n")).toContain('"aroma"');
    });
  });

  describe("slugs", () => {
    it("rechaza slugs de línea repetidos", () => {
      const datos = catalogoValido();
      datos.lineas[1].slug = "piscinas";
      expect(erroresDe(datos).join("\n")).toContain("repetido");
    });

    it("rechaza slugs de producto repetidos", () => {
      const datos = catalogoValido();
      datos.productos[1].slug = "cloro";
      expect(erroresDe(datos).join("\n")).toContain("repetido");
    });

    it("rechaza mayúsculas", () => {
      const datos = catalogoValido();
      datos.productos[0].slug = "Cloro";
      expect(erroresDe(datos).join("\n")).toContain("slug");
    });

    it("rechaza caracteres fuera de a-z, 0-9 y guion", () => {
      for (const slug of ["cloro granulado", "cloro_1", "cloró", ""]) {
        const datos = catalogoValido();
        datos.lineas[0].slug = slug;
        expect(erroresDe(datos).join("\n")).toContain("slug");
      }
    });
  });

  it("rechaza un producto cuya línea no existe", () => {
    const datos = catalogoValido();
    datos.productos[0].linea = "no-existe";
    expect(erroresDe(datos).join("\n")).toContain("no existe");
  });

  it("rechaza un producto sin variantes", () => {
    const datos = catalogoValido();
    datos.productos[0].variantes = [];
    expect(erroresDe(datos).join("\n")).toContain("al menos una variante");
  });

  describe("códigos de variante", () => {
    it("rechaza códigos repetidos en todo el archivo", () => {
      const datos = catalogoValido();
      datos.productos[1].variantes[0].codigo = "PSC001";
      expect(erroresDe(datos).join("\n")).toContain("ya se usó");
    });

    it("rechaza códigos con espacios", () => {
      const datos = catalogoValido();
      datos.productos[0].variantes[0].codigo = "PSC 001";
      expect(erroresDe(datos).join("\n")).toContain("espacios");
    });
  });

  it("rechaza presentación + aroma repetidos dentro de un producto", () => {
    const datos = catalogoValido();
    datos.productos[0].variantes[1].presentacion = "1 kg";
    expect(erroresDe(datos).join("\n")).toContain("se repite en el producto");
  });

  it("junta todos los errores en vez de detenerse en el primero", () => {
    const datos = catalogoValido();
    datos.productos[0].linea = "no-existe";
    datos.productos[1].variantes = [];
    expect(erroresDe(datos).length).toBeGreaterThanOrEqual(2);
  });
});
