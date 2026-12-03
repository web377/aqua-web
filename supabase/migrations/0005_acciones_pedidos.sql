-- Acciones del panel sobre pedidos: cambiar el estado (confirmar pago o
-- cancelar) y buscar por documento sin que el documento viaje en la URL.
-- Solo service_role puede ejecutarlas: las llama el código de servidor del
-- panel, después de comprobar la sesión del admin.

-- ---------------------------------------------------------------------------
-- cambiar_estado_pedido
-- ---------------------------------------------------------------------------
-- p_admin y p_actor (id y correo del admin) los pone el servidor desde la
-- sesión. p_actor va a pedido_eventos.actor, que guarda el correo.
-- Transiciones permitidas: pendiente_pago o vencido → pagado o cancelado.
-- Cualquier otra cosa, o un pedido inexistente, lanza TRANSICION_INVALIDA.
create function public.cambiar_estado_pedido(
  p_numero text,
  p_nuevo public.estado_pedido,
  p_admin uuid,
  p_actor text,
  p_nota text default null
)
returns public.estado_pedido
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_estado public.estado_pedido;
  v_vence_en timestamptz;
begin
  -- La fila queda bloqueada hasta el fin de la transacción: si dos personas
  -- actúan a la vez, la segunda ve el estado que dejó la primera.
  select id, estado, vence_en
  into v_id, v_estado, v_vence_en
  from public.pedidos
  where numero = p_numero
  for update;

  if not found then
    raise exception 'TRANSICION_INVALIDA';
  end if;

  -- Todavía no hay un proceso que marque los vencidos: un pendiente con el
  -- plazo cumplido cuenta como vencido, igual que se muestra en el panel.
  if v_estado = 'pendiente_pago' and v_vence_en < now() then
    v_estado := 'vencido';
  end if;

  if v_estado not in ('pendiente_pago', 'vencido')
    or p_nuevo is null
    or p_nuevo not in ('pagado', 'cancelado')
  then
    raise exception 'TRANSICION_INVALIDA';
  end if;

  update public.pedidos
  set
    estado = p_nuevo,
    pagado_en = case when p_nuevo = 'pagado' then now() else pagado_en end,
    pagado_por = case when p_nuevo = 'pagado' then p_admin else pagado_por end
  where id = v_id;

  insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor, nota)
  values (v_id, v_estado, p_nuevo, p_actor, nullif(btrim(p_nota), ''));

  return p_nuevo;
end;
$$;

comment on function public.cambiar_estado_pedido(text, public.estado_pedido, uuid, text, text) is
  'Confirma el pago o cancela un pedido pendiente o vencido y deja el evento, en una sola transacción.';

revoke all on function public.cambiar_estado_pedido(text, public.estado_pedido, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.cambiar_estado_pedido(text, public.estado_pedido, uuid, text, text)
  to service_role;

-- ---------------------------------------------------------------------------
-- buscar_pedidos_por_documento
-- ---------------------------------------------------------------------------
-- Al llamarse por rpc el documento viaja en el cuerpo de la petición. Devuelve
-- las columnas que usa la lista del panel. Con algo que no sean solo dígitos no
-- devuelve nada.
create function public.buscar_pedidos_por_documento(p_documento text)
returns table (
  numero text,
  estado public.estado_pedido,
  creado_en timestamptz,
  vence_en timestamptz,
  nombre text,
  tipo_documento public.tipo_documento,
  numero_documento text,
  metodo_entrega public.metodo_entrega,
  total_cop integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.numero,
    p.estado,
    p.creado_en,
    p.vence_en,
    p.nombre,
    p.tipo_documento,
    p.numero_documento,
    p.metodo_entrega,
    p.total_cop
  from public.pedidos p
  where p_documento ~ '^[0-9]+$'
    and p.numero_documento = p_documento
  order by p.creado_en desc
  limit 25;
$$;

comment on function public.buscar_pedidos_por_documento(text) is
  'Hasta 25 pedidos de un documento, del más reciente al más antiguo.';

revoke all on function public.buscar_pedidos_por_documento(text)
  from public, anon, authenticated;
grant execute on function public.buscar_pedidos_por_documento(text) to service_role;
