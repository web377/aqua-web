-- Ribi fase 2: referencias inactivas en Ribi, desactivaciones retenidas y
-- registro de los avisos por correo.

-- ---------------------------------------------------------------------------
-- variantes.ribi_activa
-- ---------------------------------------------------------------------------
alter table public.variantes
  add column ribi_activa boolean not null default true;

comment on column public.variantes.ribi_activa is
  'False si Ribi reporta la referencia inactiva o ya no existe: no se muestra ni se vende.';

-- Desde 0013 la tienda lee variantes por columna.
grant select (ribi_activa) on table public.variantes to anon, authenticated;

-- La política oculta las inactivas a la llave pública.
drop policy variantes_select_publico on public.variantes;
create policy variantes_select_publico
  on public.variantes
  for select
  to anon, authenticated
  using (
    ribi_activa
    and exists (
      select 1
      from public.productos p
      join public.lineas l on l.id = p.linea_id
      where p.id = variantes.producto_id
        and p.publicado = true
        and l.activa = true
    )
  );

-- ---------------------------------------------------------------------------
-- ribi_desactivaciones_retenidas: freno cuando una sincronización apagaría más
-- del 10 % de las presentaciones; esperan que alguien las aplique o descarte.
-- ---------------------------------------------------------------------------
create table public.ribi_desactivaciones_retenidas (
  variante_id uuid primary key references public.variantes (id) on delete cascade,
  detectada_en timestamptz not null default now()
);

comment on table public.ribi_desactivaciones_retenidas is
  'Desactivaciones de la última sincronización que no se aplicaron sin aprobación.';

alter table public.ribi_desactivaciones_retenidas enable row level security;
revoke all on table public.ribi_desactivaciones_retenidas from anon, authenticated;
grant all on table public.ribi_desactivaciones_retenidas to service_role;

-- ---------------------------------------------------------------------------
-- ribi_avisos: último correo de alerta enviado por tipo
-- ---------------------------------------------------------------------------
create table public.ribi_avisos (
  tipo text primary key,
  enviado_en timestamptz not null default now(),
  constraint ribi_avisos_tipo
    check (tipo in ('sincronizacion_fallida', 'sincronizacion_atrasada', 'pedido_error'))
);

comment on table public.ribi_avisos is
  'Último aviso enviado de cada tipo: máximo un correo por tipo cada 24 horas.';

alter table public.ribi_avisos enable row level security;
revoke all on table public.ribi_avisos from anon, authenticated;
grant all on table public.ribi_avisos to service_role;

-- ---------------------------------------------------------------------------
-- aplicar_precios: igual que en 0013, y además actualiza ribi_activa con
-- "activas": [{ "codigo_ribi": "...", "activa": false }]  (solo las que cambian)
-- ---------------------------------------------------------------------------
create or replace function public.aplicar_precios(p jsonb)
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

  update public.variantes v
  set ribi_activa = a.activa
  from jsonb_to_recordset(coalesce(p -> 'activas', '[]'::jsonb))
    as a(codigo_ribi text, activa boolean)
  where v.codigo_ribi = a.codigo_ribi
    and v.ribi_activa is distinct from a.activa;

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

revoke all on function public.aplicar_precios(jsonb) from public, anon, authenticated;
grant execute on function public.aplicar_precios(jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- crear_pedido: igual que en 0011, y además rechaza las variantes inactivas.
-- Usa service_role, que no pasa por la política de arriba.
-- ---------------------------------------------------------------------------
create or replace function public.crear_pedido(p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_clave uuid := (p ->> 'clave_idempotencia')::uuid;
  v_user_id uuid := (p ->> 'user_id')::uuid;
  v_tarifa integer := (p ->> 'tarifa_domicilio')::integer;
  v_gratis_desde integer := (p ->> 'domicilio_gratis_desde')::integer;
  v_metodo public.metodo_entrega := (p ->> 'metodo_entrega')::public.metodo_entrega;
  v_items jsonb;
  v_invalidos text;
  v_subtotal integer;
  v_domicilio integer;
  v_pedido public.pedidos%rowtype;
begin
  -- Reintento con la misma clave: se devuelve el pedido ya creado, sin tocar nada.
  select * into v_pedido from public.pedidos where clave_idempotencia = v_clave;
  if found then
    return jsonb_build_object(
      'numero', v_pedido.numero,
      'subtotal_cop', v_pedido.subtotal_cop,
      'domicilio_cop', v_pedido.domicilio_cop,
      'total_cop', v_pedido.total_cop,
      'nuevo', false
    );
  end if;

  -- Resuelve cada código contra el catálogo. Los precios salen solo de variantes.
  -- Se compara sin espacios y en mayúsculas, igual que el carrito del navegador.
  -- Los códigos repetidos se suman. Una línea sin variante vendible queda con
  -- variante_id null.
  select coalesce(jsonb_agg(to_jsonb(r) order by r.codigo), '[]'::jsonb)
  into v_items
  from (
    select
      pe.codigo,
      pe.cantidad,
      v.id as variante_id,
      v.codigo_ribi,
      v.nombre_producto,
      v.presentacion,
      v.aroma,
      v.precio_cop,
      v.iva_porcentaje
    from (
      select
        upper(regexp_replace(l ->> 'codigo', '\s', '', 'g')) as codigo,
        sum((l ->> 'cantidad')::integer)::integer as cantidad
      from jsonb_array_elements(p -> 'lineas') as l
      group by 1
    ) as pe
    left join lateral (
      select
        va.id,
        va.codigo_ribi,
        pr.nombre as nombre_producto,
        va.presentacion,
        va.aroma,
        va.precio_cop,
        va.iva_porcentaje
      from public.variantes va
      join public.productos pr on pr.id = va.producto_id
      join public.lineas li on li.id = pr.linea_id
      where upper(regexp_replace(va.codigo_ribi, '\s', '', 'g')) = pe.codigo
        and va.disponible
        and va.ribi_activa
        and va.precio_cop is not null
        and pr.publicado
        and li.activa
      order by va.id
      limit 1
    ) as v on true
  ) as r;

  select string_agg(i ->> 'codigo', ',' order by i ->> 'codigo')
  into v_invalidos
  from jsonb_array_elements(v_items) as i
  where i ->> 'variante_id' is null;

  if v_invalidos is not null or jsonb_array_length(v_items) = 0 then
    raise exception 'CARRITO_INVALIDO:%', coalesce(v_invalidos, '');
  end if;

  select sum((i ->> 'precio_cop')::integer * (i ->> 'cantidad')::integer)::integer
  into v_subtotal
  from jsonb_array_elements(v_items) as i;

  -- Misma regla que calcularDomicilio (src/lib/domicilio/calcular.ts): sin tarifa
  -- no hay cobro, y desde el umbral el domicilio es gratis. Si cambia una, cambia la otra.
  v_domicilio := case
    when v_tarifa is null or v_subtotal >= v_gratis_desde then 0
    else v_tarifa
  end;

  insert into public.pedidos (
    tipo_documento, numero_documento, nombre, email, telefono,
    metodo_entrega, departamento, ciudad, id_departamento_ribi, id_ciudad_ribi,
    direccion, indicaciones, zona,
    subtotal_cop, domicilio_cop, total_cop,
    vence_en, autorizacion_datos_en, clave_idempotencia, user_id
  )
  values (
    (p ->> 'tipo_documento')::public.tipo_documento,
    p ->> 'numero_documento',
    p ->> 'nombre',
    p ->> 'email',
    p ->> 'telefono',
    v_metodo,
    -- Al recoger en tienda no se guarda dirección.
    case when v_metodo = 'recoger_en_tienda' then null else p ->> 'departamento' end,
    case when v_metodo = 'recoger_en_tienda' then null else p ->> 'ciudad' end,
    case when v_metodo = 'recoger_en_tienda' then null else p ->> 'id_departamento_ribi' end,
    case when v_metodo = 'recoger_en_tienda' then null else p ->> 'id_ciudad_ribi' end,
    case when v_metodo = 'recoger_en_tienda' then null else p ->> 'direccion' end,
    case when v_metodo = 'recoger_en_tienda' then null else p ->> 'indicaciones' end,
    case when v_metodo = 'recoger_en_tienda' then null else p ->> 'zona' end,
    v_subtotal,
    v_domicilio,
    v_subtotal + v_domicilio,
    now() + interval '24 hours',
    now(),
    v_clave,
    v_user_id
  )
  on conflict (clave_idempotencia) do nothing
  returning * into v_pedido;

  -- Dos peticiones con la misma clave a la vez: la otra ganó la carrera.
  -- Se devuelve su pedido y esta transacción no inserta nada más.
  if not found then
    select * into v_pedido from public.pedidos where clave_idempotencia = v_clave;
    return jsonb_build_object(
      'numero', v_pedido.numero,
      'subtotal_cop', v_pedido.subtotal_cop,
      'domicilio_cop', v_pedido.domicilio_cop,
      'total_cop', v_pedido.total_cop,
      'nuevo', false
    );
  end if;

  insert into public.pedido_items (
    pedido_id, variante_id, codigo_ribi, nombre_producto, presentacion, aroma,
    precio_unitario_cop, iva_porcentaje, cantidad, subtotal_cop
  )
  select
    v_pedido.id, t.variante_id, t.codigo_ribi, t.nombre_producto, t.presentacion, t.aroma,
    t.precio_cop, t.iva_porcentaje, t.cantidad, t.precio_cop * t.cantidad
  from jsonb_to_recordset(v_items) as t(
    variante_id uuid,
    codigo_ribi text,
    nombre_producto text,
    presentacion text,
    aroma text,
    precio_cop integer,
    iva_porcentaje numeric,
    cantidad integer
  );

  insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor)
  values (v_pedido.id, null, 'pendiente_pago', 'sistema');

  return jsonb_build_object(
    'numero', v_pedido.numero,
    'subtotal_cop', v_pedido.subtotal_cop,
    'domicilio_cop', v_pedido.domicilio_cop,
    'total_cop', v_pedido.total_cop,
    'nuevo', true
  );
end;
$$;

revoke all on function public.crear_pedido(jsonb) from public, anon, authenticated;
grant execute on function public.crear_pedido(jsonb) to service_role;
