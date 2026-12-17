-- Un pago en proceso (efectivo, transferencia) espera el veredicto de Mercado
-- Pago, sin plazo propio: la rama 'en_proceso' de actualizar_pago_mp ya no
-- mueve vence_en. Todo lo demás es igual a 0020.

create or replace function public.actualizar_pago_mp(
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
      -- Pago en proceso (efectivo, transferencia): se espera el veredicto de
      -- Mercado Pago, sin plazo propio. vence_en no se toca.
      update public.pedidos
      set mp_estado = 'en_proceso'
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
  'Aplica el estado de la order de Mercado Pago a un pedido, con su evento, en una sola transacción. Un pago en proceso queda en espera del veredicto de Mercado Pago, sin plazo propio. Devuelve: pagado, cancelado, reembolsado, en_espera, sin_cambios, reembolsar_monto (monto distinto; cancela el pedido) o reembolsar_tarde (aprobó con el pedido ya cancelado o vencido).';

revoke all on function public.actualizar_pago_mp(text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.actualizar_pago_mp(text, text, text, integer)
  to service_role;
