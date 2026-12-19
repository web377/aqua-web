-- Reembolsos registrados a mano y webhook sin errores ante reembolsos.
--
-- 1. pedido_reembolsos y registrar_reembolso: Angélica anota en el panel una
--    devolución de dinero (total o parcial). El dinero se devuelve fuera del
--    panel (Mercado Pago, Bold, transferencia o efectivo): esto solo lo registra.
-- 2. mp_estado admite 'reembolso_parcial' y cancelado_motivo admite 'reembolsado'.
-- 3. actualizar_pago_mp (copia de 0021): un reembolso de Mercado Pago sobre un
--    pedido ya pagado ya no lanza TRANSICION_INVALIDA; solo anota mp_estado.

alter table public.pedidos
  drop constraint pedidos_mp_estado_valido,
  drop constraint pedidos_cancelado_motivo_valido,
  add constraint pedidos_mp_estado_valido check (
    mp_estado in (
      'creada', 'en_proceso', 'aprobada', 'rechazada', 'vencida', 'cancelada',
      'reembolsada', 'reembolso_parcial'
    )
  ),
  add constraint pedidos_cancelado_motivo_valido check (
    cancelado_motivo in (
      'pago_no_completado', 'pago_rechazado', 'pago_sin_confirmar', 'pago_monto_invalido',
      'reembolsado'
    )
  );

create table public.pedido_reembolsos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  monto_cop integer not null,
  tipo text not null,
  medio text not null,
  nota text,
  creado_por uuid,
  creado_en timestamptz not null default now(),
  constraint pedido_reembolsos_monto_positivo check (monto_cop > 0),
  constraint pedido_reembolsos_tipo_valido check (tipo in ('parcial', 'total')),
  constraint pedido_reembolsos_medio_valido check (
    medio in ('mercadopago', 'bold', 'transferencia', 'efectivo')
  ),
  constraint pedido_reembolsos_nota_largo check (nota is null or length(nota) <= 300)
);

comment on table public.pedido_reembolsos is
  'Reembolsos registrados a mano desde el panel. Solo anotan una devolución hecha fuera del sistema; nunca la ejecutan.';
comment on column public.pedido_reembolsos.creado_por is
  'Id del usuario administrador que lo registró.';

create index pedido_reembolsos_pedido_id_idx on public.pedido_reembolsos (pedido_id);

alter table public.pedido_reembolsos enable row level security;
-- Sin políticas para anon ni authenticated: solo el servidor (service_role).
revoke all on table public.pedido_reembolsos from anon, authenticated;
grant all on table public.pedido_reembolsos to service_role;

create or replace function public.registrar_reembolso(
  p_numero text,
  p_tipo text,
  p_monto_cop integer,
  p_medio text,
  p_nota text,
  p_admin uuid,
  p_actor text default null
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_estado public.estado_pedido;
  v_total integer;
  v_reembolsado integer;
  v_saldo integer;
  v_monto integer;
  v_nuevo public.estado_pedido;
  v_medio_texto text;
  v_nota text;
begin
  -- La fila queda bloqueada: dos reembolsos a la vez no pueden pasarse del saldo.
  select id, estado, total_cop
  into v_id, v_estado, v_total
  from public.pedidos
  where numero = p_numero
  for update;

  if not found then
    raise exception 'TRANSICION_INVALIDA';
  end if;

  if v_estado not in ('pagado', 'enviado_a_ribisoft', 'error_envio_ribisoft', 'enviado', 'entregado') then
    raise exception 'TRANSICION_INVALIDA';
  end if;

  if p_tipo not in ('parcial', 'total') or p_medio not in ('mercadopago', 'bold', 'transferencia', 'efectivo') then
    raise exception 'MONTO_INVALIDO';
  end if;

  select coalesce(sum(monto_cop), 0) into v_reembolsado
  from public.pedido_reembolsos
  where pedido_id = v_id;

  v_saldo := v_total - v_reembolsado;
  if v_saldo <= 0 then
    raise exception 'YA_REEMBOLSADO';
  end if;

  if p_tipo = 'total' then
    -- El monto lo fija la base: el que llegue se ignora.
    v_monto := v_saldo;
  else
    -- Parcial: de 1 a saldo - 1. Reembolsar todo el saldo es un reembolso total.
    -- "is not true" también rechaza un monto nulo.
    if (p_monto_cop between 1 and v_saldo - 1) is not true then
      raise exception 'MONTO_INVALIDO';
    end if;
    v_monto := p_monto_cop;
  end if;

  v_nota := nullif(btrim(p_nota), '');

  insert into public.pedido_reembolsos (pedido_id, monto_cop, tipo, medio, nota, creado_por)
  values (v_id, v_monto, p_tipo, p_medio, v_nota, p_admin);

  v_medio_texto := case p_medio
    when 'mercadopago' then 'Mercado Pago'
    when 'bold' then 'Bold'
    when 'transferencia' then 'transferencia'
    else 'efectivo'
  end;

  -- Un reembolso total de un pedido que no se entregó lo cancela; uno entregado
  -- conserva su estado.
  v_nuevo := v_estado;
  if p_tipo = 'total' then
    if v_estado <> 'entregado' then
      v_nuevo := 'cancelado';
    end if;
    -- Con el dinero ya devuelto, un pago de Mercado Pago pasa a 'reembolsada':
    -- así el cron de cierre de pagos no vuelve a reembolsarlo por la API (un
    -- pedido cancelado con mp_estado 'aprobada' se reembolsa automáticamente).
    update public.pedidos
    set
      estado = v_nuevo,
      cancelado_motivo = case when v_nuevo = 'cancelado' then 'reembolsado' else cancelado_motivo end,
      mp_estado = case when mp_estado in ('aprobada', 'reembolso_parcial') then 'reembolsada' else mp_estado end
    where id = v_id;
  end if;

  insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor, nota)
  values (
    v_id, v_estado, v_nuevo, coalesce(p_actor, p_admin::text, 'admin'),
    case p_tipo when 'total' then 'Reembolso total de $' else 'Reembolso parcial de $' end
      || replace(to_char(v_monto, 'FM999,999,999,999'), ',', '.')
      || ' por ' || v_medio_texto
  );

  return v_saldo - v_monto;
end;
$$;

comment on function public.registrar_reembolso(text, text, integer, text, text, uuid, text) is
  'Registra un reembolso hecho fuera del sistema, con su evento, en una sola transacción. Solo para pedidos pagados en adelante y con saldo. Un total de un pedido no entregado lo cancela (motivo reembolsado). Devuelve el saldo que queda.';

revoke all on function public.registrar_reembolso(text, text, integer, text, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.registrar_reembolso(text, text, integer, text, text, uuid, text)
  to service_role;

-- ---------------------------------------------------------------------------
-- actualizar_pago_mp: copia de 0021; cambia solo la rama de reembolsos.
-- ---------------------------------------------------------------------------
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
    if v_estado in ('pagado', 'enviado_a_ribisoft', 'error_envio_ribisoft', 'enviado', 'entregado') then
      -- Pedido ya atendido y devuelto desde Mercado Pago: la persona del panel lo
      -- ve y decide. Solo se anota el estado; el pedido no cambia ni deja evento.
      update public.pedidos set mp_estado = 'reembolsada' where id = v_id;
      return 'sin_cambios';
    end if;

    if v_estado not in ('cancelado', 'vencido') then
      raise exception 'TRANSICION_INVALIDA';
    end if;

    update public.pedidos set mp_estado = 'reembolsada' where id = v_id;

    insert into public.pedido_eventos (pedido_id, estado_anterior, estado_nuevo, actor, nota)
    values (v_id, v_estado, v_estado, 'mercadopago', 'Pago reembolsado automáticamente');

    return 'reembolsado';

  elsif p_mp_estado = 'reembolso_parcial' then
    if v_estado in ('pagado', 'enviado_a_ribisoft', 'error_envio_ribisoft', 'enviado', 'entregado') then
      update public.pedidos set mp_estado = 'reembolso_parcial' where id = v_id;
      return 'sin_cambios';
    elsif v_estado = 'pendiente_pago' then
      return 'en_espera';
    end if;
    return 'sin_cambios';
  end if;

  raise exception 'ESTADO_MP_INVALIDO';
end;
$$;

comment on function public.actualizar_pago_mp(text, text, text, integer) is
  'Aplica el estado de la order de Mercado Pago a un pedido, con su evento, en una sola transacción. Un pago en proceso queda en espera del veredicto de Mercado Pago, sin plazo propio. Un reembolso (total o parcial) de un pedido ya pagado solo anota el estado en mp_estado y devuelve sin_cambios. Devuelve: pagado, cancelado, reembolsado, en_espera, sin_cambios, reembolsar_monto (monto distinto; cancela el pedido) o reembolsar_tarde (aprobó con el pedido ya cancelado o vencido).';

revoke all on function public.actualizar_pago_mp(text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.actualizar_pago_mp(text, text, text, integer)
  to service_role;
