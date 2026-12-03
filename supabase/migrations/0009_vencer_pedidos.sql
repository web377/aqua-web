-- Vencimiento automático: marca como vencidos los pedidos cuyo plazo de pago ya
-- pasó y programa la tarea con pg_cron (Supabase Cron).

-- Devuelve cuántos pedidos cambió. El cambio y los eventos van en una sola
-- instrucción: o quedan los dos o ninguno. Si el panel está confirmando un pago
-- a la vez, el update vuelve a revisar el estado tras el bloqueo y no lo pisa.
create function public.marcar_pedidos_vencidos()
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
    where estado = 'pendiente_pago' and vence_en < now()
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
  'Pasa a vencido los pedidos pendiente_pago con el plazo cumplido y deja un evento por pedido. La ejecuta pg_cron.';

revoke all on function public.marcar_pedidos_vencidos() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Programación cada 15 minutos
-- ---------------------------------------------------------------------------
-- Instalación y permisos como los documenta Supabase (Cron → Install). Con
-- "if not exists" también sirve si la extensión ya se activó desde el dashboard.
create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- Un trabajo con el mismo nombre se reemplaza, no se duplica.
select cron.schedule(
  'marcar-pedidos-vencidos',
  '*/15 * * * *',
  'select public.marcar_pedidos_vencidos()'
);
