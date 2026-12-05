-- Fecha en que se autorizó el tratamiento de datos al crear la cuenta. En ese
-- momento la persona aún no ha escrito sus datos, así que la fila de clientes
-- nace solo con user_id y la fecha, y los cuatro datos pasan a ser opcionales.

alter table public.clientes
  add column autorizacion_datos_en timestamptz,
  alter column nombre drop not null,
  alter column tipo_documento drop not null,
  alter column numero_documento drop not null,
  alter column telefono drop not null,
  -- Los datos siguen guardándose completos o no se guardan. Las restricciones de
  -- formato de 0011 se mantienen (con null no se evalúan).
  add constraint clientes_datos_completos
    check (num_nulls(nombre, tipo_documento, numero_documento, telefono) in (0, 4));

comment on column public.clientes.autorizacion_datos_en is
  'Cuándo autorizó el tratamiento de datos al crear la cuenta; null en cuentas anteriores. Lo pone el servidor.';

-- clientes no tiene permisos por columna: anon y authenticated no acceden a la
-- tabla y service_role la tiene completa (0011), lo que incluye la columna nueva.
-- Se repite el revoke para que esta migración no dependa de ello.
revoke all on table public.clientes from anon, authenticated;
