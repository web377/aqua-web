-- Cuentas de clientes: datos y direcciones guardadas, el vínculo opcional de un
-- pedido con su cuenta, crear_pedido con user_id y "nuevo", y la consulta de los
-- pedidos de un cliente. Nada es accesible para anon ni authenticated: solo el
-- código de servidor (service_role), que filtra por el usuario de la sesión.

-- ---------------------------------------------------------------------------
-- clientes
-- ---------------------------------------------------------------------------
create table public.clientes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  tipo_documento public.tipo_documento not null,
  numero_documento text not null,
  telefono text not null,

  constraint clientes_nombre_longitud check (char_length(nombre) between 3 and 120),
  constraint clientes_numero_documento_digitos check (numero_documento ~ '^[0-9]{5,15}$'),
  constraint clientes_telefono_digitos check (telefono ~ '^[0-9]{10}$')
);

comment on table public.clientes is
  'Datos que un cliente guarda en su cuenta para no volver a escribirlos al comprar.';

-- ---------------------------------------------------------------------------
-- clientes_direcciones
-- ---------------------------------------------------------------------------
-- Las mismas columnas de dirección que public.pedidos. El máximo de 5 por
-- usuario lo valida el servidor.
create table public.clientes_direcciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  departamento text not null,
  ciudad text not null,
  id_departamento_ribi text not null,
  id_ciudad_ribi text not null,
  direccion text not null,
  indicaciones text,
  creado_en timestamptz not null default now(),

  constraint clientes_direcciones_direccion_longitud
    check (char_length(direccion) between 5 and 200),
  constraint clientes_direcciones_indicaciones_longitud
    check (indicaciones is null or char_length(indicaciones) <= 300)
);

comment on table public.clientes_direcciones is
  'Direcciones de envío guardadas por un cliente.';

create index clientes_direcciones_user_id_idx on public.clientes_direcciones (user_id);

-- ---------------------------------------------------------------------------
-- pedidos: cuenta del comprador
-- ---------------------------------------------------------------------------
-- Al eliminar la cuenta el pedido se conserva y queda sin usuario.
alter table public.pedidos
  add column user_id uuid references auth.users (id) on delete set null;

comment on column public.pedidos.user_id is
  'Cuenta desde la que se hizo el pedido; null si fue como invitado. Lo pone el servidor desde la sesión.';

create index pedidos_user_id_idx on public.pedidos (user_id);

-- ---------------------------------------------------------------------------
-- crear_pedido
-- ---------------------------------------------------------------------------
-- Reemplaza la de 0004. Cambios: lee user_id de p (lo pone solo el servidor) y
-- devuelve "nuevo": true si insertó el pedido, false si devolvió uno existente
-- por la clave de idempotencia.
-- Salida: { numero, subtotal_cop, domicilio_cop, total_cop, nuevo }.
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

comment on function public.crear_pedido(jsonb) is
  'Crea un pedido pendiente_pago con precios del catálogo, en una sola transacción. Idempotente por clave_idempotencia; "nuevo" dice si lo insertó.';

-- ---------------------------------------------------------------------------
-- pedidos_de_cliente
-- ---------------------------------------------------------------------------
-- Pedidos de la cuenta y los de invitado hechos con su correo verificado. Al
-- llamarse por rpc el correo viaja en el cuerpo de la petición, no en la URL.
-- p_user_id y p_email los pone el servidor desde la sesión; p_email va en null
-- si el correo no está verificado.
create function public.pedidos_de_cliente(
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
  select p.*
  from public.pedidos p
  where (
      p.user_id = p_user_id
      or (p.user_id is null and lower(p.email) = lower(p_email))
    )
    and (p_numero is null or p.numero = p_numero);
$$;

comment on function public.pedidos_de_cliente(uuid, text, text) is
  'Pedidos de un cliente: los de su cuenta y los de invitado con su correo verificado.';

-- ---------------------------------------------------------------------------
-- Seguridad: RLS sin políticas y permisos solo para service_role
-- ---------------------------------------------------------------------------
alter table public.clientes enable row level security;
alter table public.clientes_direcciones enable row level security;

revoke all on table public.clientes from anon, authenticated;
revoke all on table public.clientes_direcciones from anon, authenticated;
revoke all on function public.pedidos_de_cliente(uuid, text, text)
  from public, anon, authenticated;
-- create or replace conserva los permisos de 0004; se repiten para que esta
-- migración no dependa de ello.
revoke all on function public.crear_pedido(jsonb) from public, anon, authenticated;

grant all on table public.clientes to service_role;
grant all on table public.clientes_direcciones to service_role;
grant execute on function public.pedidos_de_cliente(uuid, text, text) to service_role;
grant execute on function public.crear_pedido(jsonb) to service_role;
