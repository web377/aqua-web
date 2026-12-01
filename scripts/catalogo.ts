// Tipos de data/catalogo.json y su validación. No accede a red ni a disco:
// recibe los datos ya leídos, para poder probarla sin Supabase.

export type LineaCatalogo = {
  slug: string;
  nombre: string;
  orden: number;
};

export type VarianteCatalogo = {
  codigo: string;
  presentacion: string;
  aroma: string | null;
  disponible: boolean;
  nombreRibi: string;
};

export type ProductoCatalogo = {
  slug: string;
  nombre: string;
  /** Slug de la línea a la que pertenece. */
  linea: string;
  descripcion: string;
  variantes: VarianteCatalogo[];
};

export type Catalogo = {
  lineas: LineaCatalogo[];
  productos: ProductoCatalogo[];
};

export type ResultadoValidacion =
  | { ok: true; catalogo: Catalogo }
  | { ok: false; errores: string[] };

const PATRON_SLUG = /^[a-z0-9-]+$/;

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function esTextoNoVacio(valor: unknown): valor is string {
  return typeof valor === "string" && valor.trim() !== "";
}

export function validarCatalogo(datos: unknown): ResultadoValidacion {
  const errores: string[] = [];

  if (!esObjeto(datos)) {
    return { ok: false, errores: ["El archivo debe ser un objeto JSON."] };
  }
  if (!Array.isArray(datos.lineas)) {
    errores.push('"lineas" debe ser un arreglo.');
  }
  if (!Array.isArray(datos.productos)) {
    errores.push('"productos" debe ser un arreglo.');
  }
  if (!Array.isArray(datos.lineas) || !Array.isArray(datos.productos)) {
    return { ok: false, errores };
  }

  // --- Líneas ---
  const slugsLineas = new Set<string>();
  const lineas: LineaCatalogo[] = [];
  datos.lineas.forEach((linea: unknown, i: number) => {
    const donde = `lineas[${i}]`;
    if (!esObjeto(linea)) {
      errores.push(`${donde}: debe ser un objeto.`);
      return;
    }
    const { slug, nombre, orden } = linea;
    if (typeof slug !== "string" || !PATRON_SLUG.test(slug)) {
      errores.push(
        `${donde}: el slug debe ser texto en minúsculas con solo a-z, 0-9 y guion (recibido: ${JSON.stringify(slug)}).`,
      );
    } else if (slugsLineas.has(slug)) {
      errores.push(`${donde}: el slug de línea "${slug}" está repetido.`);
    } else {
      slugsLineas.add(slug);
    }
    if (!esTextoNoVacio(nombre)) {
      errores.push(`${donde}: "nombre" debe ser un texto no vacío.`);
    }
    if (typeof orden !== "number" || !Number.isInteger(orden)) {
      errores.push(`${donde}: "orden" debe ser un número entero.`);
    }
    if (
      typeof slug === "string" &&
      esTextoNoVacio(nombre) &&
      typeof orden === "number"
    ) {
      lineas.push({ slug, nombre, orden });
    }
  });

  // --- Productos y variantes ---
  const slugsProductos = new Set<string>();
  const codigos = new Map<string, string>(); // código → dónde apareció primero
  const productos: ProductoCatalogo[] = [];
  datos.productos.forEach((producto: unknown, i: number) => {
    const donde = `productos[${i}]`;
    if (!esObjeto(producto)) {
      errores.push(`${donde}: debe ser un objeto.`);
      return;
    }
    const { slug, nombre, linea, descripcion, variantes } = producto;
    const etiqueta =
      typeof slug === "string" ? `${donde} ("${slug}")` : donde;

    if (typeof slug !== "string" || !PATRON_SLUG.test(slug)) {
      errores.push(
        `${etiqueta}: el slug debe ser texto en minúsculas con solo a-z, 0-9 y guion (recibido: ${JSON.stringify(slug)}).`,
      );
    } else if (slugsProductos.has(slug)) {
      errores.push(`${etiqueta}: el slug de producto "${slug}" está repetido.`);
    } else {
      slugsProductos.add(slug);
    }
    if (!esTextoNoVacio(nombre)) {
      errores.push(`${etiqueta}: "nombre" debe ser un texto no vacío.`);
    }
    if (typeof descripcion !== "string") {
      errores.push(`${etiqueta}: "descripcion" debe ser un texto.`);
    }
    if (typeof linea !== "string") {
      errores.push(`${etiqueta}: "linea" debe ser el slug de una línea.`);
    } else if (!slugsLineas.has(linea)) {
      errores.push(`${etiqueta}: la línea "${linea}" no existe en "lineas".`);
    }

    if (!Array.isArray(variantes)) {
      errores.push(`${etiqueta}: "variantes" debe ser un arreglo.`);
      return;
    }
    if (variantes.length === 0) {
      errores.push(`${etiqueta}: debe tener al menos una variante.`);
    }

    const combinaciones = new Set<string>();
    const variantesValidas: VarianteCatalogo[] = [];
    variantes.forEach((variante: unknown, j: number) => {
      const dondeVariante = `${etiqueta} variantes[${j}]`;
      if (!esObjeto(variante)) {
        errores.push(`${dondeVariante}: debe ser un objeto.`);
        return;
      }
      const { codigo, presentacion, aroma, disponible, nombreRibi } = variante;
      if (!esTextoNoVacio(codigo)) {
        errores.push(`${dondeVariante}: "codigo" debe ser un texto no vacío.`);
      } else if (/\s/.test(codigo)) {
        errores.push(
          `${dondeVariante}: el código ${JSON.stringify(codigo)} no puede tener espacios.`,
        );
      } else if (codigos.has(codigo)) {
        errores.push(
          `${dondeVariante}: el código "${codigo}" ya se usó en ${codigos.get(codigo)}.`,
        );
      } else {
        codigos.set(codigo, dondeVariante);
      }
      if (!esTextoNoVacio(presentacion)) {
        errores.push(
          `${dondeVariante}: "presentacion" debe ser un texto no vacío.`,
        );
      }
      if (aroma !== null && !esTextoNoVacio(aroma)) {
        errores.push(
          `${dondeVariante}: "aroma" debe ser un texto no vacío o null.`,
        );
      }
      if (typeof disponible !== "boolean") {
        errores.push(`${dondeVariante}: "disponible" debe ser true o false.`);
      }
      if (!esTextoNoVacio(nombreRibi)) {
        errores.push(`${dondeVariante}: "nombreRibi" debe ser un texto no vacío.`);
      }
      if (esTextoNoVacio(presentacion) && (aroma === null || esTextoNoVacio(aroma))) {
        const combinacion = JSON.stringify([presentacion, aroma]);
        if (combinaciones.has(combinacion)) {
          errores.push(
            `${dondeVariante}: la combinación presentación "${presentacion}" + aroma ${JSON.stringify(aroma)} se repite en el producto.`,
          );
        }
        combinaciones.add(combinacion);
      }
      if (
        esTextoNoVacio(codigo) &&
        esTextoNoVacio(presentacion) &&
        (aroma === null || esTextoNoVacio(aroma)) &&
        typeof disponible === "boolean" &&
        esTextoNoVacio(nombreRibi)
      ) {
        variantesValidas.push({
          codigo,
          presentacion,
          aroma,
          disponible,
          nombreRibi,
        });
      }
    });

    if (
      typeof slug === "string" &&
      esTextoNoVacio(nombre) &&
      typeof linea === "string" &&
      typeof descripcion === "string"
    ) {
      productos.push({
        slug,
        nombre,
        linea,
        descripcion,
        variantes: variantesValidas,
      });
    }
  });

  if (errores.length > 0) return { ok: false, errores };
  return { ok: true, catalogo: { lineas, productos } };
}
