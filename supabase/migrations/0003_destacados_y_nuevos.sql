-- Productos destacados y nuevos: agrega a public.productos las marcas que usará el inicio.
-- Solo esquema: no toca políticas ni permisos, las columnas nuevas heredan los de la tabla.
-- El panel de administración las editará más adelante.

alter table public.productos
  add column destacado boolean not null default false,
  add column nuevo boolean not null default false,
  add column orden_destacado integer not null default 0;

comment on column public.productos.destacado is
  'Si es true, el producto aparece en "Productos destacados" del inicio.';
comment on column public.productos.nuevo is
  'Si es true, el producto aparece en "Recién llegados a la tienda en línea" del inicio.';
comment on column public.productos.orden_destacado is
  'Posición del producto en esas secciones del inicio; menor primero.';
