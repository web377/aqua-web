-- Estadísticas del inicio del panel. Una sola función que devuelve los totales ya
-- agregados (sin datos del comprador). Los meses y los días se cortan en hora de
-- Bogotá. Solo service_role puede ejecutarla: la llama el servidor del panel
-- después de comprobar la sesión del admin.
--
-- Cuenta como venta un pedido pagado, enviado o entregado, en la fecha en que se
-- confirmó el pago (pagado_en).
--
-- El mes anterior se compara en el mismo período: desde su inicio hasta el mismo
-- día y hora de hoy. Si no tiene ese día (es más corto), entra completo.

create function public.estadisticas_panel()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with
  -- Límites como instantes: primero se calcula el calendario de Bogotá y luego
  -- se convierte de vuelta a timestamptz.
  limites as (
    select
      date_trunc('month', ahora) at time zone 'America/Bogota' as inicio_mes,
      (date_trunc('month', ahora) - interval '1 month')
        at time zone 'America/Bogota' as inicio_mes_anterior,
      -- Fin del período comparable. Cuando hoy es un día que el mes anterior no
      -- tiene (31 de marzo frente a febrero), se toma hasta su último día.
      case
        when extract(day from ahora)
          > extract(day from date_trunc('month', ahora) - interval '1 day')
        then date_trunc('month', ahora)
        else ahora - interval '1 month'
      end at time zone 'America/Bogota' as fin_periodo_anterior,
      ahora::date as hoy
    from (select now() at time zone 'America/Bogota' as ahora) as reloj
  ),
  ventas as (
    select
      p.id,
      p.total_cop,
      p.pagado_en,
      (p.pagado_en at time zone 'America/Bogota')::date as dia
    from public.pedidos p, limites l
    where p.estado in ('pagado', 'enviado', 'entregado')
      and p.pagado_en >= least(
        l.inicio_mes_anterior,
        (l.hoy - 29)::timestamp at time zone 'America/Bogota'
      )
  ),
  del_mes as (
    select v.id, v.total_cop
    from ventas v, limites l
    where v.pagado_en >= l.inicio_mes
  ),
  creados as (
    select
      count(*) as total,
      count(*) filter (where p.estado in ('pagado', 'enviado', 'entregado')) as pagados
    from public.pedidos p, limites l
    where p.creado_en >= l.inicio_mes
  ),
  -- Los 30 días que terminan hoy, también los que no vendieron.
  dias as (
    select d::date as dia
    from limites l,
      generate_series(
        (l.hoy - 29)::timestamp,
        l.hoy::timestamp,
        interval '1 day'
      ) as d
  ),
  por_dia as (
    select d.dia, coalesce(sum(v.total_cop), 0) as total
    from dias d
    left join ventas v on v.dia = d.dia
    group by d.dia
  ),
  -- Por nombre: junta las presentaciones de un mismo producto. El nombre es la
  -- copia guardada en el pedido.
  mas_vendidos as (
    select i.nombre_producto as nombre, sum(i.cantidad) as unidades
    from public.pedido_items i
    join del_mes m on m.id = i.pedido_id
    group by i.nombre_producto
    order by sum(i.cantidad) desc, i.nombre_producto
    limit 5
  )
  select jsonb_build_object(
    'ventas_mes',
      (select coalesce(sum(total_cop), 0) from del_mes),
    'pedidos_pagados_mes',
      (select count(*) from del_mes),
    'ventas_mes_anterior',
      (
        select coalesce(sum(v.total_cop), 0)
        from ventas v, limites l
        where v.pagado_en >= l.inicio_mes_anterior
          and v.pagado_en < l.fin_periodo_anterior
      ),
    'pedidos_creados_mes',
      (select total from creados),
    'creados_pagados_mes',
      (select pagados from creados),
    'por_dia',
      (
        select jsonb_agg(jsonb_build_object('dia', dia, 'total', total) order by dia)
        from por_dia
      ),
    'mas_vendidos',
      (
        select coalesce(
          jsonb_agg(
            jsonb_build_object('nombre', nombre, 'unidades', unidades)
            order by unidades desc, nombre
          ),
          '[]'::jsonb
        )
        from mas_vendidos
      )
  );
$$;

comment on function public.estadisticas_panel() is
  'Totales del inicio del panel (mes actual y mismo período del anterior, ventas de 30 días y más vendidos), en hora de Bogotá.';

-- Las funciones son ejecutables por PUBLIC por defecto.
revoke all on function public.estadisticas_panel() from public, anon, authenticated;
grant execute on function public.estadisticas_panel() to service_role;
