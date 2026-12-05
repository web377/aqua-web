-- Domicilio con mapa: punto de entrega del pedido.

-- ---------------------------------------------------------------------------
-- pedidos.latitud y pedidos.longitud
-- ---------------------------------------------------------------------------
alter table public.pedidos
  add column latitud numeric,
  add column longitud numeric,
  add constraint pedidos_coordenadas_validas check (
    (latitud is null and longitud is null)
    or (
      latitud is not null and longitud is not null
      and latitud between -90 and 90
      and longitud between -180 and 180
    )
  );

comment on column public.pedidos.latitud is
  'Latitud del punto de entrega a domicilio. Dato personal: solo lo ve el panel.';
comment on column public.pedidos.longitud is
  'Longitud del punto de entrega a domicilio. Dato personal: solo lo ve el panel.';

-- ---------------------------------------------------------------------------
-- crear_pedido: igual que en 0015, y además guarda "latitud" y "longitud"
-- (solo en domicilio).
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
    direccion, indicaciones, zona, latitud, longitud,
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
    case when v_metodo = 'domicilio' then (p ->> 'latitud')::numeric end,
    case when v_metodo = 'domicilio' then (p ->> 'longitud')::numeric end,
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

-- ---------------------------------------------------------------------------
-- pedidos_de_cliente: devuelve filas completas de pedidos, así que las columnas
-- nuevas saldrían solas. Se devuelven en null. Se conserva el tipo de retorno
-- para que sigan funcionando las relaciones embebidas (ítems y eventos).
-- ---------------------------------------------------------------------------
create or replace function public.pedidos_de_cliente(
  p_user_id uuid,
  p_email text,
  p_numero text default null
)
returns setof public.pedidos
language sql
stable
security invoker
set search_path = ''
as $$
  select r.*
  from public.pedidos p
  cross join lateral jsonb_populate_record(
    p, '{"latitud": null, "longitud": null}'::jsonb
  ) as r
  where (
      p.user_id = p_user_id
      or (p.user_id is null and lower(p.email) = lower(p_email))
    )
    and (p_numero is null or p.numero = p_numero);
$$;

-- buscar_pedidos_por_documento (0005) enumera sus columnas: no expone las nuevas.

revoke all on function public.crear_pedido(jsonb) from public, anon, authenticated;
grant execute on function public.crear_pedido(jsonb) to service_role;
revoke all on function public.pedidos_de_cliente(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.pedidos_de_cliente(uuid, text, text) to service_role;
