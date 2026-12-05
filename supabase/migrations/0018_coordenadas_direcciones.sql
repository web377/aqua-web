-- Punto del mapa en las direcciones guardadas de Villavicencio, para que el
-- checkout lo use sin volver a marcarlo. Las de otras ciudades y las guardadas
-- antes quedan sin punto.

alter table public.clientes_direcciones
  add column latitud numeric,
  add column longitud numeric,
  add constraint clientes_direcciones_coordenadas_validas check (
    (latitud is null and longitud is null)
    or (
      latitud is not null and longitud is not null
      and latitud between -90 and 90
      and longitud between -180 and 180
    )
  );

comment on column public.clientes_direcciones.latitud is
  'Latitud del punto de entrega guardado. Dato personal: solo lo ve su dueño.';
comment on column public.clientes_direcciones.longitud is
  'Longitud del punto de entrega guardado. Dato personal: solo lo ve su dueño.';

-- La tabla no tiene permisos por columna: anon y authenticated no acceden y
-- service_role la tiene completa (0011). Se repite el revoke para no depender de ello.
revoke all on table public.clientes_direcciones from anon, authenticated;
