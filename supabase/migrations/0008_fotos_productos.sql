-- Fotos de productos en Supabase Storage y orden propio para "recién llegados".

-- ---------------------------------------------------------------------------
-- Bucket "productos"
-- ---------------------------------------------------------------------------
-- Público: cualquiera puede descargar una foto por su URL pública, sin política
-- de lectura (así nadie puede además listar el bucket).
-- No se crea ninguna política en storage.objects: con RLS activo, anon y
-- authenticated no pueden subir, cambiar ni borrar. Solo service_role (el
-- servidor del panel y el script de carga) escribe, porque salta RLS.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'productos',
  'productos',
  true,
  5242880, -- 5 MB
  array['image/webp', 'image/jpeg', 'image/png']
);

-- ---------------------------------------------------------------------------
-- productos: orden de "recién llegados"
-- ---------------------------------------------------------------------------
-- Hasta ahora las dos secciones del inicio compartían orden_destacado: mover un
-- producto en una lo movía en la otra.
alter table public.productos
  add column orden_nuevo integer not null default 0;

-- Se conserva el orden que se ve hoy.
update public.productos set orden_nuevo = orden_destacado;

comment on column public.productos.orden_destacado is
  'Posición del producto en "Productos destacados" del inicio; menor primero.';
comment on column public.productos.orden_nuevo is
  'Posición del producto en "Recién llegados" del inicio; menor primero.';
