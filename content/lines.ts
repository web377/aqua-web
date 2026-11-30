// Provisional. En el bloque 2 las líneas se leerán de la base de datos.

export type ProductLine = {
  slug: string;
  name: string;
};

export const productLines: ProductLine[] = [
  { slug: "piscinas-y-accesorios", name: "Piscinas y accesorios" },
  { slug: "aseo-hogar-e-institucional", name: "Aseo hogar e institucional" },
  { slug: "implementos-de-aseo", name: "Implementos de aseo" },
  { slug: "aromas-y-esencias", name: "Aromas y esencias" },
  { slug: "quimicos-y-materias-primas", name: "Químicos y materias primas" },
  { slug: "cuidado-automotriz", name: "Cuidado automotriz" },
  { slug: "cuidado-personal", name: "Cuidado personal" },
];
