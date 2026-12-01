// Provisional. En el bloque 2 las líneas se leerán de la base de datos.

export type ProductLine = {
  slug: string;
  name: string;
  /** Nombre corto para espacios estrechos (fila del encabezado, placeholders). */
  shortName: string;
};

export const productLines: ProductLine[] = [
  { slug: "piscinas-y-accesorios", name: "Piscinas y accesorios", shortName: "Piscinas" },
  { slug: "aseo-hogar-e-institucional", name: "Aseo hogar e institucional", shortName: "Aseo" },
  { slug: "implementos-de-aseo", name: "Implementos de aseo", shortName: "Implementos" },
  { slug: "aromas-y-esencias", name: "Aromas y esencias", shortName: "Aromas" },
  { slug: "quimicos-y-materias-primas", name: "Químicos y materias primas", shortName: "Químicos" },
  { slug: "cuidado-automotriz", name: "Cuidado automotriz", shortName: "Automotriz" },
  { slug: "cuidado-personal", name: "Cuidado personal", shortName: "Cuidado personal" },
];

/** Nombre corto de la línea; si el slug no existe, devuelve el propio slug. */
export function shortNameOf(slug: string): string {
  return productLines.find((line) => line.slug === slug)?.shortName ?? slug;
}
