-- Estado del envío a Ribi, separado del estado del pedido. Los valores
-- enviado_a_ribisoft y error_envio_ribisoft de estado_pedido quedan sin uso.
-- ribi_numero y ribi_ultimo_error ya existen desde 0002.

create type public.estado_ribi as enum ('pendiente', 'enviando', 'enviado', 'error');

alter table public.pedidos
  add column ribi_estado public.estado_ribi,
  add column if not exists ribi_numero text,
  add column ribi_intentos integer not null default 0,
  add column if not exists ribi_ultimo_error text,
  add column ribi_actualizado_en timestamptz,
  add constraint pedidos_ribi_intentos_no_negativo check (ribi_intentos >= 0);

comment on column public.pedidos.ribi_estado is
  'Envío a Ribi. Null hasta que se confirma el pago.';
comment on column public.pedidos.ribi_intentos is
  'Veces que se ha intentado enviar a Ribi.';
comment on column public.pedidos.ribi_ultimo_error is
  'Código y clasificación del último error de envío a Ribi. Sin cuerpos ni datos personales.';
comment on column public.pedidos.ribi_actualizado_en is
  'Último cambio de ribi_estado.';

create index pedidos_ribi_estado_idx on public.pedidos (ribi_estado)
  where ribi_estado is not null;

-- Igual que en 0007, y además deja el pedido pendiente de Ribi al confirmar el
-- pago. Las entregas no dependen de ribi_estado.
create or replace function public.cambiar_estado_pedido(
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
  v_metodo public.metodo_entrega;
  v_permitido boolean;
begin
  -- La fila queda bloqueada hasta el fin de la transacción: si dos personas
  -- actúan a la vez, la segunda ve el estado que dejó la primera.
  select id, estado, vence_en, metodo_entrega
  into v_id, v_estado, v_vence_en, v_metodo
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

  v_permitido := case
    when v_estado in ('pendiente_pago', 'vencido')
      then p_nuevo in ('pagado', 'cancelado')
    when v_estado = 'pagado' and v_metodo = 'recoger_en_tienda'
      then p_nuevo = 'entregado'
    when v_estado = 'pagado'
      then p_nuevo = 'enviado'
    when v_estado = 'enviado'
      then p_nuevo = 'entregado'
    else false
  end;

  -- "is not true" también rechaza un p_nuevo nulo.
  if v_permitido is not true then
    raise exception 'TRANSICION_INVALIDA';
  end if;

  update public.pedidos
  set
    estado = p_nuevo,
    pagado_en = case when p_nuevo = 'pagado' then now() else pagado_en end,
    pagado_por = case when p_nuevo = 'pagado' then p_admin else pagado_por end,
    ribi_estado = case
      when p_nuevo = 'pagado' then 'pendiente'::public.estado_ribi
      else ribi_estado
    end,
    ribi_actualizado_en = case when p_nuevo = 'pagado' then now() else ribi_actualizado_en end
  where id = v_id;

  insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor, nota)
  values (v_id, v_estado, p_nuevo, p_actor, nullif(btrim(p_nota), ''));

  return p_nuevo;
end;
$$;

comment on function public.cambiar_estado_pedido(text, public.estado_pedido, uuid, text, text) is
  'Cambia el estado de un pedido (pago, cancelación o entrega) y deja el evento, en una sola transacción.';

revoke all on function public.cambiar_estado_pedido(text, public.estado_pedido, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.cambiar_estado_pedido(text, public.estado_pedido, uuid, text, text)
  to service_role;
