-- Sincronización de precios con Ribi: registro de ejecuciones, historial de
-- precios, precio retenido por variante y aplicar_precios(), que escribe todo en
-- una sola transacción. Todo es exclusivo de service_role.

-- ---------------------------------------------------------------------------
-- ribi_sincronizaciones
-- ---------------------------------------------------------------------------
create table public.ribi_sincronizaciones (
  id uuid primary key default gen_random_uuid(),
  inicio timestamptz not null default now(),
  fin timestamptz,
  modo text not null,
  estado text not null default 'en_curso',
  actualizados integer not null default 0,
  sin_precio integer not null default 0,
  retenidos integer not null default 0,
  codigo_error text,
  constraint ribi_sincronizaciones_modo
    check (modo in ('simulacion', 'aplicacion')),
  constraint ribi_sincronizaciones_estado
    check (estado in ('en_curso', 'exitosa', 'fallida'))
);

comment on table public.ribi_sincronizaciones is
  'Una fila por cada ejecución de la sincronización de precios con Ribi.';
comment on column public.ribi_sincronizaciones.actualizados is
  'Precios que cambiaron (en simulación, los que cambiarían).';
comment on column public.ribi_sincronizaciones.sin_precio is
  'Variantes de la web que en Ribi no tienen precio o lo tienen en 0.';
comment on column public.ribi_sincronizaciones.retenidos is
  'Cambios de más del 50 % que no se aplican sin aprobación.';
comment on column public.ribi_sincronizaciones.codigo_error is
  'Código del error si la ejecución falló. Sin mensajes ni cuerpos.';

create index ribi_sincronizaciones_inicio_idx
  on public.ribi_sincronizaciones (inicio desc);

-- ---------------------------------------------------------------------------
-- precio_historial
-- ---------------------------------------------------------------------------
create table public.precio_historial (
  id uuid primary key default gen_random_uuid(),
  variante_id uuid not null references public.variantes (id) on delete cascade,
  precio_anterior integer,
  precio_nuevo integer,
  origen text not null,
  fecha timestamptz not null default now(),
  constraint precio_historial_origen
    check (origen in ('cron', 'panel', 'script', 'aprobacion'))
);

comment on table public.precio_historial is
  'Cada cambio de precio hecho por la integración con Ribi. Solo se insertan filas.';

create index precio_historial_variante_id_idx
  on public.precio_historial (variante_id, fecha desc);

-- ---------------------------------------------------------------------------
-- variantes.precio_ribi_retenido
-- ---------------------------------------------------------------------------
alter table public.variantes
  add column precio_ribi_retenido integer,
  add constraint variantes_precio_ribi_retenido_positivo
    check (precio_ribi_retenido is null or precio_ribi_retenido > 0);

comment on column public.variantes.precio_ribi_retenido is
  'Precio de Ribi que cambia más del 50 % y espera aprobación en el panel.';

-- La tienda lee variantes con la llave pública. El permiso pasa a ser por
-- columna para que el precio retenido no quede visible: toda columna nueva que
-- la tienda deba leer necesita su propio grant.
revoke select on table public.variantes from anon, authenticated;
grant select (
  id, producto_id, codigo_ribi, nombre_ribi, presentacion, aroma, precio_cop,
  iva_porcentaje, disponible, orden, precio_actualizado_en, creado_en,
  actualizado_en
) on table public.variantes to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Seguridad: solo service_role
-- ---------------------------------------------------------------------------
alter table public.ribi_sincronizaciones enable row level security;
alter table public.precio_historial enable row level security;

revoke all on table public.ribi_sincronizaciones from anon, authenticated;
revoke all on table public.precio_historial from anon, authenticated;

grant all on table public.ribi_sincronizaciones to service_role;
grant all on table public.precio_historial to service_role;

-- ---------------------------------------------------------------------------
-- aplicar_precios
-- ---------------------------------------------------------------------------
-- p = {
--   "origen": "cron" | "panel" | "script" | "aprobacion",
--   "precios":    [{ "codigo_ribi": "...", "precio": 1000 | null }],  (cambian)
--   "sin_cambio": ["codigo", ...],   (confirmados: dejan de estar retenidos)
--   "retenidos":  [{ "codigo_ribi": "...", "precio": 5000 }],
--   "ivas":       [{ "codigo_ribi": "...", "iva": 19 }],  (cambian)
--   "sincronizacion_id": "uuid" (opcional), "sin_precio": 3 (opcional)
-- }
-- Devuelve cuántos precios cambiaron. Si algo falla no se escribe nada.
create function public.aplicar_precios(p jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_origen text := p ->> 'origen';
  v_sincronizacion uuid := (p ->> 'sincronizacion_id')::uuid;
  v_actualizados integer;
begin
  with entrada as (
    select e.codigo_ribi, e.precio
    from jsonb_to_recordset(coalesce(p -> 'precios', '[]'::jsonb))
      as e(codigo_ribi text, precio integer)
  ),
  anteriores as (
    select v.id, v.precio_cop as anterior, e.precio as nuevo
    from public.variantes v
    join entrada e on e.codigo_ribi = v.codigo_ribi
    for update of v
  ),
  cambiadas as (
    update public.variantes v
    set precio_cop = a.nuevo, precio_actualizado_en = now()
    from anteriores a
    where v.id = a.id and a.anterior is distinct from a.nuevo
    returning v.id, a.anterior, a.nuevo
  ),
  historial as (
    insert into public.precio_historial
      (variante_id, precio_anterior, precio_nuevo, origen)
    select c.id, c.anterior, c.nuevo, v_origen from cambiadas c
    returning 1
  )
  select count(*) into v_actualizados from historial;

  update public.variantes
  set precio_ribi_retenido = null
  where precio_ribi_retenido is not null
    and codigo_ribi in (
      select e.codigo_ribi
      from jsonb_to_recordset(coalesce(p -> 'precios', '[]'::jsonb))
        as e(codigo_ribi text)
      union all
      select s.codigo
      from jsonb_array_elements_text(coalesce(p -> 'sin_cambio', '[]'::jsonb))
        as s(codigo)
    );

  update public.variantes v
  set precio_ribi_retenido = r.precio
  from jsonb_to_recordset(coalesce(p -> 'retenidos', '[]'::jsonb))
    as r(codigo_ribi text, precio integer)
  where v.codigo_ribi = r.codigo_ribi
    and v.precio_ribi_retenido is distinct from r.precio;

  -- El IVA va aparte del precio: no se retiene ni entra al historial.
  update public.variantes v
  set iva_porcentaje = i.iva
  from jsonb_to_recordset(coalesce(p -> 'ivas', '[]'::jsonb))
    as i(codigo_ribi text, iva numeric(5, 2))
  where v.codigo_ribi = i.codigo_ribi
    and v.iva_porcentaje is distinct from i.iva;

  if v_sincronizacion is not null then
    update public.ribi_sincronizaciones
    set
      fin = now(),
      estado = 'exitosa',
      actualizados = v_actualizados,
      sin_precio = coalesce((p ->> 'sin_precio')::integer, 0),
      retenidos = jsonb_array_length(coalesce(p -> 'retenidos', '[]'::jsonb))
    where id = v_sincronizacion;
  end if;

  return v_actualizados;
end;
$$;

comment on function public.aplicar_precios(jsonb) is
  'Aplica precios e IVA de Ribi, guarda el historial y los retenidos en una sola transacción.';

revoke all on function public.aplicar_precios(jsonb) from public, anon, authenticated;
grant execute on function public.aplicar_precios(jsonb) to service_role;
