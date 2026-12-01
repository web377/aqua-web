export type Linea = {
  slug: string;
  nombre: string;
  orden: number;
};

export type Variante = {
  codigo: string;
  presentacion: string;
  aroma: string | null;
  /** Precio con IVA incluido en COP; null = sin precio, no se puede vender. */
  precioCop: number | null;
  disponible: boolean;
  orden: number;
};

export type Producto = {
  slug: string;
  nombre: string;
  descripcion: string | null;
  /** Ruta en Supabase Storage; null = todavía sin imagen. */
  imagenPath: string | null;
  linea: { slug: string; nombre: string };
  variantes: Variante[];
};
