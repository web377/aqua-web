-- Pago en línea con Mercado Pago (Checkout Pro, API de Orders).
--
-- El servidor crea el pedido (crear_pedido), crea la order en Mercado Pago y la
-- registra aquí (registrar_order_mp). El estado de la order lo consulta siempre
-- el servidor a Mercado Pago (webhook, pantalla de espera y un cron) y llama a
-- actualizar_pago_mp: nada de lo que llegue del navegador cambia un pedido.
-- Un pedido cancelado nunca pasa a pagado: si Mercado Pago aprueba tarde, la
-- función lo avisa y el servidor reembolsa. Los pedidos sin Mercado Pago (envío
-- a otra ciudad) no cambian.

-- ---------------------------------------------------------------------------
-- Columnas de Mercado Pago en pedidos
-- ---------------------------------------------------------------------------
alter table public.pedidos
  add column mp_order_id text,
  add column mp_creada_en timestamptz,
  add column mp_estado text,
  add column cancelado_motivo text,
  add constraint pedidos_mp_order_id_largo check (length(mp_order_id) between 1 and 64),
  add constraint pedidos_mp_estado_valido check (
    mp_estado in (
      'creada', 'en_proceso', 'aprobada', 'rechazada', 'vencida', 'cancelada', 'reembolsada'
    )
  ),
  add constraint pedidos_cancelado_motivo_valido check (
    cancelado_motivo in (
      'pago_no_completado', 'pago_rechazado', 'pago_sin_confirmar', 'pago_monto_invalido'
    )
  );

comment on column public.pedidos.mp_order_id is
  'Id de la order en Mercado Pago. Null en los pedidos que no se pagan en línea.';
comment on column public.pedidos.mp_creada_en is
  'Cuándo se registró la order de Mercado Pago.';
comment on column public.pedidos.mp_estado is
  'Último estado de la order según Mercado Pago, consultado por el servidor. Null sin order.';
comment on column public.pedidos.cancelado_motivo is
  'Por qué el pago canceló el pedido. Null en las cancelaciones hechas desde el panel.';

-- Un id de order pertenece a un solo pedido.
create unique index pedidos_mp_order_id_idx on public.pedidos (mp_order_id)
  where mp_order_id is not null;

-- ---------------------------------------------------------------------------
-- registrar_order_mp
-- ---------------------------------------------------------------------------
-- Guarda la order creada para un pedido y fija su vencimiento (la order dura 15
-- minutos). Es idempotente: repetir la misma order no cambia nada.
create function public.registrar_order_mp(
  p_numero text,
  p_mp_order_id text,
  p_vence_en timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_estado public.estado_pedido;
  v_metodo public.metodo_entrega;
  v_order_actual text;
begin
  -- La fila queda bloqueada hasta el fin de la transacción.
  select id, estado, metodo_entrega, mp_order_id
  into v_id, v_estado, v_metodo, v_order_actual
  from public.pedidos
  where numero = p_numero
  for update;

  if not found then
    raise exception 'PEDIDO_NO_EXISTE';
  end if;

  if v_metodo = 'envio_otra_ciudad' then
    raise exception 'METODO_SIN_PAGO_EN_LINEA';
  end if;

  -- Sin order no hay nada que registrar (y un null dejaría el pedido a medias).
  if p_mp_order_id is null then
    raise exception 'ORDER_INVALIDA';
  end if;

  if v_order_actual = p_mp_order_id then
    return;
  end if;
  if v_order_actual is not null then
    raise exception 'ORDER_YA_ASIGNADA';
  end if;

  if v_estado <> 'pendiente_pago' then
    raise exception 'PEDIDO_NO_PENDIENTE';
  end if;

  -- La order dura 15 minutos; se deja un minuto de margen. Un nulo también se rechaza.
  if p_vence_en is null or p_vence_en < now() or p_vence_en > now() + interval '16 minutes' then
    raise exception 'VENCIMIENTO_INVALIDO';
  end if;

  update public.pedidos
  set
    mp_order_id = p_mp_order_id,
    mp_creada_en = now(),
    mp_estado = 'creada',
    vence_en = p_vence_en
  where id = v_id;
end;
$$;

comment on function public.registrar_order_mp(text, text, timestamptz) is
  'Registra la order de Mercado Pago de un pedido pendiente y fija su vencimiento. Idempotente.';

revoke all on function public.registrar_order_mp(text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.registrar_order_mp(text, text, timestamptz)
  to service_role;

-- ---------------------------------------------------------------------------
-- actualizar_pago_mp
-- ---------------------------------------------------------------------------
-- Aplica al pedido el estado de la order que el servidor consultó a Mercado
-- Pago. Devuelve qué pasó para que el servidor sepa si debe reembolsar:
--   pagado, cancelado, reembolsado, en_espera, sin_cambios,
--   reembolsar_monto (aprobó un monto distinto al total; el pedido se cancela),
--   reembolsar_tarde (aprobó cuando el pedido ya no estaba pendiente).
create function public.actualizar_pago_mp(
  p_numero text,
  p_mp_order_id text,
  p_mp_estado text,
  p_monto_cop integer
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_estado public.estado_pedido;
  v_total integer;
  v_order_actual text;
  v_mp_creada_en timestamptz;
  v_mp_estado_actual text;
  v_motivo text;
  v_nota text;
begin
  -- La fila queda bloqueada: el webhook, la pantalla de espera y el cron pueden
  -- llegar a la vez, y el segundo ve lo que dejó el primero.
  select id, estado, total_cop, mp_order_id, mp_creada_en, mp_estado
  into v_id, v_estado, v_total, v_order_actual, v_mp_creada_en, v_mp_estado_actual
  from public.pedidos
  where numero = p_numero
  for update;

  if not found then
    raise exception 'PEDIDO_NO_EXISTE';
  end if;

  if v_order_actual is distinct from p_mp_order_id then
    raise exception 'ORDER_NO_COINCIDE';
  end if;

  -- Ya reembolsado: repetir la consulta (webhook, cron) no cambia nada.
  if v_mp_estado_actual = 'reembolsada' and p_mp_estado in ('aprobada', 'reembolsada') then
    return 'sin_cambios';
  end if;

  if p_mp_estado = 'creada' then
    -- Order recién creada, sin novedades: nunca es un error.
    if v_estado = 'pendiente_pago' then
      return 'en_espera';
    end if;
    return 'sin_cambios';

  elsif p_mp_estado = 'aprobada' then
    if v_estado = 'pendiente_pago' then
      -- "is not true" también cubre un monto nulo: ante la duda se reembolsa.
      if (p_monto_cop = v_total) is not true then
        -- Se cancela para que el reembolso posterior ('reembolsada') sea válido.
        update public.pedidos
        set
          estado = 'cancelado',
          cancelado_motivo = 'pago_monto_invalido',
          mp_estado = 'aprobada'
        where id = v_id;

        insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor, nota)
        values (
          v_id, v_estado, 'cancelado', 'mercadopago',
          'Mercado Pago aprobó un monto distinto al total; se reembolsa'
        );

        return 'reembolsar_monto';
      end if;

      update public.pedidos
      set
        estado = 'pagado',
        pagado_en = now(),
        pagado_por = null,
        mp_estado = 'aprobada',
        ribi_estado = 'pendiente',
        ribi_actualizado_en = now()
      where id = v_id;

      insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor, nota)
      values (v_id, v_estado, 'pagado', 'mercadopago', 'Pago confirmado por Mercado Pago');

      return 'pagado';
    elsif v_estado in ('cancelado', 'vencido') then
      -- Cobró un pedido que ya no se puede atender: el estado no cambia.
      update public.pedidos set mp_estado = 'aprobada' where id = v_id;
      return 'reembolsar_tarde';
    end if;
    return 'sin_cambios';

  elsif p_mp_estado = 'en_proceso' then
    if v_estado = 'pendiente_pago' then
      -- Pagos que tardan en acreditarse (efectivo, transferencia): más plazo.
      update public.pedidos
      set
        mp_estado = 'en_proceso',
        vence_en = coalesce(v_mp_creada_en, now()) + interval '60 minutes'
      where id = v_id;
      return 'en_espera';
    end if;
    return 'sin_cambios';

  elsif p_mp_estado in ('rechazada', 'vencida', 'cancelada') then
    if v_estado = 'pendiente_pago' then
      v_motivo := case p_mp_estado
        when 'rechazada' then 'pago_rechazado'
        when 'vencida' then 'pago_no_completado'
        else 'pago_sin_confirmar'
      end;
      v_nota := case p_mp_estado
        when 'rechazada' then 'Pago rechazado por Mercado Pago'
        when 'vencida' then 'La order de Mercado Pago venció sin pago'
        else 'Mercado Pago canceló la order sin confirmar el pago'
      end;

      update public.pedidos
      set
        estado = 'cancelado',
        cancelado_motivo = v_motivo,
        mp_estado = p_mp_estado
      where id = v_id;

      insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor, nota)
      values (v_id, v_estado, 'cancelado', 'mercadopago', v_nota);

      return 'cancelado';
    end if;
    return 'sin_cambios';

  elsif p_mp_estado = 'reembolsada' then
    if v_estado not in ('cancelado', 'vencido') then
      raise exception 'TRANSICION_INVALIDA';
    end if;

    update public.pedidos set mp_estado = 'reembolsada' where id = v_id;

    insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor, nota)
    values (v_id, v_estado, v_estado, 'mercadopago', 'Pago reembolsado automáticamente');

    return 'reembolsado';
  end if;

  raise exception 'ESTADO_MP_INVALIDO';
end;
$$;

comment on function public.actualizar_pago_mp(text, text, text, integer) is
  'Aplica el estado de la order de Mercado Pago a un pedido, con su evento, en una sola transacción. Devuelve: pagado, cancelado, reembolsado, en_espera, sin_cambios, reembolsar_monto (monto distinto; cancela el pedido) o reembolsar_tarde (aprobó con el pedido ya cancelado o vencido).';

revoke all on function public.actualizar_pago_mp(text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.actualizar_pago_mp(text, text, text, integer)
  to service_role;

-- ---------------------------------------------------------------------------
-- marcar_pedidos_vencidos: sin los pedidos de Mercado Pago
-- ---------------------------------------------------------------------------
-- Igual que en 0009, salvo que no toca los pedidos con order de Mercado Pago:
-- esos los cierra el servidor después de consultar a Mercado Pago, porque un
-- pago puede aprobarse justo al vencer. La programación de pg_cron no cambia.
create or replace function public.marcar_pedidos_vencidos()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cambiados integer;
begin
  with vencidos as (
    update public.pedidos
    set estado = 'vencido'
    where estado = 'pendiente_pago' and vence_en < now() and mp_order_id is null
    returning id
  )
  insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor)
  select id, 'pendiente_pago', 'vencido', 'sistema'
  from vencidos;

  get diagnostics v_cambiados = row_count;
  return v_cambiados;
end;
$$;

comment on function public.marcar_pedidos_vencidos() is
  'Pasa a vencido los pedidos pendiente_pago sin order de Mercado Pago con el plazo cumplido y deja un evento por pedido. La ejecuta pg_cron.';

revoke all on function public.marcar_pedidos_vencidos() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- cambiar_estado_pedido: el pago en línea solo lo confirma Mercado Pago
-- ---------------------------------------------------------------------------
-- Igual que en 0014, con una sola diferencia: un pedido con order de Mercado
-- Pago no se puede marcar pagado desde el panel (usa actualizar_pago_mp).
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
  v_mp_order_id text;
  v_permitido boolean;
begin
  -- La fila queda bloqueada hasta el fin de la transacción: si dos personas
  -- actúan a la vez, la segunda ve el estado que dejó la primera.
  select id, estado, vence_en, metodo_entrega, mp_order_id
  into v_id, v_estado, v_vence_en, v_metodo, v_mp_order_id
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

  -- El pago en línea lo confirma solo Mercado Pago, nunca una persona del panel.
  if p_nuevo = 'pagado' and v_mp_order_id is not null then
    raise exception 'PAGO_SOLO_POR_MERCADOPAGO';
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
  'Cambia el estado de un pedido (pago, cancelación o entrega) y deja el evento, en una sola transacción. El pago de un pedido con Mercado Pago solo lo confirma actualizar_pago_mp.';

revoke all on function public.cambiar_estado_pedido(text, public.estado_pedido, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.cambiar_estado_pedido(text, public.estado_pedido, uuid, text, text)
  to service_role;
