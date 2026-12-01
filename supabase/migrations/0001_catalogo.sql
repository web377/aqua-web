-- Catálogo: líneas de producto, productos y variantes (presentación y aroma).
-- Crea también set_actualizado_en(), que mantiene actualizado_en en las tablas que lo tienen.
-- Lectura pública solo de lo activo y publicado; escribir es exclusivo de service_role.

-- ---------------------------------------------------------------------------
-- Función compartida: actualiza actualizado_en en cada UPDATE
-- ---------------------------------------------------------------------------
create function public.set_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

comment on function public.set_actualizado_en() is
  'Trigger BEFORE UPDATE: pone actualizado_en = now() en la fila modificada.';

-- ---------------------------------------------------------------------------
-- lineas
-- ---------------------------------------------------------------------------
create table public.lineas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nombre text not null,
  orden integer not null default 0,
  activa boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.lineas is
  'Líneas de producto del catálogo (por ejemplo, piscinas o aseo). Agrupan productos.';
comment on column public.lineas.slug is
  'Identificador legible para la URL; es único.';
comment on column public.lineas.orden is
  'Posición al listar las líneas; menor primero.';
comment on column public.lineas.activa is
  'Si es false, la línea y todos sus productos dejan de verse en la tienda.';

create trigger lineas_set_actualizado_en
  before update on public.lineas
  for each row execute function public.set_actualizado_en();

-- ---------------------------------------------------------------------------
-- productos
-- ---------------------------------------------------------------------------
create table public.productos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nombre text not null,
  linea_id uuid not null references public.lineas (id) on delete restrict,
  descripcion text,
  imagen_path text,
  publicado boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.productos is
  'Producto que se muestra en la tienda. Lo que se compra son sus variantes.';
comment on column public.productos.slug is
  'Identificador legible para la URL; es único.';
comment on column public.productos.imagen_path is
  'Ruta del archivo en Supabase Storage. Null = todavía no tiene imagen.';
comment on column public.productos.publicado is
  'Si es false, el producto y sus variantes no se ven en la tienda.';

create index productos_linea_id_idx on public.productos (linea_id);

create trigger productos_set_actualizado_en
  before update on public.productos
  for each row execute function public.set_actualizado_en();

-- ---------------------------------------------------------------------------
-- variantes
-- ---------------------------------------------------------------------------
create table public.variantes (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id) on delete cascade,
  codigo_ribi text not null unique,
  nombre_ribi text not null,
  presentacion text not null,
  aroma text,
  precio_cop integer,
  iva_porcentaje numeric(5, 2),
  disponible boolean not null default true,
  orden integer not null default 0,
  precio_actualizado_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint variantes_precio_cop_no_negativo
    check (precio_cop is null or precio_cop >= 0),
  -- NULLS NOT DISTINCT: dos variantes sin aroma de la misma presentación
  -- también cuentan como duplicadas (requiere PostgreSQL 15 o superior).
  constraint variantes_producto_presentacion_aroma_unica
    unique nulls not distinct (producto_id, presentacion, aroma)
);

comment on table public.variantes is
  'Presentación vendible de un producto (tamaño y, si aplica, aroma). Es lo que entra al pedido.';
comment on column public.variantes.codigo_ribi is
  'Código del artículo en Ribisoft; es único y enlaza con el inventario.';
comment on column public.variantes.nombre_ribi is
  'Nombre del artículo tal como está en Ribisoft.';
comment on column public.variantes.aroma is
  'Null si el producto no maneja aroma.';
comment on column public.variantes.precio_cop is
  'Precio con IVA incluido (lista 1 de Ribisoft) en pesos colombianos, sin decimales. Null = sin precio, no se puede vender.';
comment on column public.variantes.iva_porcentaje is
  'Porcentaje de IVA del artículo. Null hasta sincronizar con Ribisoft.';
comment on column public.variantes.disponible is
  'Disponible o agotada. No se guardan cantidades de inventario.';
comment on column public.variantes.orden is
  'Posición dentro del producto; menor primero.';
comment on column public.variantes.precio_actualizado_en is
  'Última vez que el precio se sincronizó desde Ribisoft.';

create index variantes_producto_id_idx on public.variantes (producto_id);

create trigger variantes_set_actualizado_en
  before update on public.variantes
  for each row execute function public.set_actualizado_en();

-- ---------------------------------------------------------------------------
-- Seguridad: RLS, permisos y políticas
-- ---------------------------------------------------------------------------
alter table public.lineas enable row level security;
alter table public.productos enable row level security;
alter table public.variantes enable row level security;

-- El proyecto no concede permisos automáticos: se parte de cero.
revoke all on table public.lineas from anon, authenticated;
revoke all on table public.productos from anon, authenticated;
revoke all on table public.variantes from anon, authenticated;

grant select on table public.lineas to anon, authenticated;
grant select on table public.productos to anon, authenticated;
grant select on table public.variantes to anon, authenticated;

grant all on table public.lineas to service_role;
grant all on table public.productos to service_role;
grant all on table public.variantes to service_role;
grant all on all sequences in schema public to service_role;

-- Solo SELECT para anon y authenticated; sin políticas de escritura.
create policy lineas_select_publico
  on public.lineas
  for select
  to anon, authenticated
  using (activa = true);

create policy productos_select_publico
  on public.productos
  for select
  to anon, authenticated
  using (
    publicado = true
    and exists (
      select 1
      from public.lineas l
      where l.id = productos.linea_id
        and l.activa = true
    )
  );

create policy variantes_select_publico
  on public.variantes
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.productos p
      join public.lineas l on l.id = p.linea_id
      where p.id = variantes.producto_id
        and p.publicado = true
        and l.activa = true
    )
  );
