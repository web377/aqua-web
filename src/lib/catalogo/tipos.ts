export type Linea = {
  slug: string;
  nombre: string;
  orden: number;
  /** Para el lastModified del sitemap. */
  actualizadoEn?: string;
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
  /** Aparece en "Productos destacados" del inicio. */
  destacado: boolean;
  /** Aparece en "Recién llegados a la tienda en línea" del inicio. */
  nuevo: boolean;
  /** Posición en "Productos destacados"; menor primero. */
  ordenDestacado: number;
  /** Posición en "Recién llegados"; menor primero. */
  ordenNuevo: number;
  linea: { slug: string; nombre: string };
  variantes: Variante[];
  /** Último cambio del producto o de sus variantes. */
  actualizadoEn?: string;
};
