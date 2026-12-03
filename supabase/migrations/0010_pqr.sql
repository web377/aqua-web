-- PQR: peticiones, quejas, reclamos y sugerencias, y la función que cambia su
-- estado. La tabla no es accesible para anon ni authenticated: solo el código de
-- servidor (service_role).

create type public.tipo_pqr as enum ('peticion', 'queja', 'reclamo', 'sugerencia');

create type public.estado_pqr as enum ('recibida', 'en_tramite', 'respondida', 'cerrada');

-- ---------------------------------------------------------------------------
-- Radicado: PQR-AAAA-NNNNNN
-- ---------------------------------------------------------------------------
create sequence public.pqr_consecutivo;

-- El año se toma en hora de Bogotá, igual que en el número de pedido.
create function public.generar_radicado_pqr()
returns text
language sql
volatile
set search_path = ''
as $$
  select 'PQR-'
    || to_char(now() at time zone 'America/Bogota', 'YYYY')
    || '-'
    || lpad(nextval('public.pqr_consecutivo')::text, 6, '0');
$$;

comment on function public.generar_radicado_pqr() is
  'Devuelve el siguiente radicado de PQR, por ejemplo PQR-2026-000001.';

-- ---------------------------------------------------------------------------
-- pqr
-- ---------------------------------------------------------------------------
create table public.pqr (
  id uuid primary key default gen_random_uuid(),
  radicado text not null unique default public.generar_radicado_pqr(),
  tipo public.tipo_pqr not null,

  -- Quien la presenta
  nombre text not null,
  tipo_documento public.tipo_documento not null,
  numero_documento text not null,
  email text not null,
  telefono text not null,

  -- Pedido al que se refiere, si indica uno. Es texto libre con formato: no se
  -- comprueba que exista, para no revelar qué pedidos hay.
  numero_pedido text,
  mensaje text not null,
  autorizacion_datos_en timestamptz not null,

  estado public.estado_pqr not null default 'recibida',
  respuesta text,
  respondida_en timestamptz,
  respondida_por text,

  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint pqr_mensaje_longitud check (char_length(mensaje) between 1 and 2000),
  constraint pqr_respuesta_longitud check (char_length(respuesta) between 1 and 2000),
  constraint pqr_respondida_completa check (
    estado not in ('respondida', 'cerrada')
    or (respuesta is not null and respondida_en is not null and respondida_por is not null)
  )
);

comment on table public.pqr is
  'Peticiones, quejas, reclamos y sugerencias recibidas por la tienda.';
comment on column public.pqr.radicado is
  'Número visible para quien la presenta, generado por generar_radicado_pqr().';
comment on column public.pqr.autorizacion_datos_en is
  'Momento en que aceptó la política de tratamiento de datos (Ley 1581).';
comment on column public.pqr.respuesta is
  'Respuesta enviada por correo.';
comment on column public.pqr.respondida_por is
  'Correo de la persona del panel que respondió.';

create index pqr_estado_creado_en_idx on public.pqr (estado, creado_en);

create trigger pqr_set_actualizado_en
  before update on public.pqr
  for each row execute function public.set_actualizado_en();

-- ---------------------------------------------------------------------------
-- cambiar_estado_pqr
-- ---------------------------------------------------------------------------
-- Transiciones permitidas:
--   recibida → en_tramite
--   recibida o en_tramite → respondida  (exige p_respuesta)
--   respondida → cerrada
-- Cualquier otra cosa, o un radicado inexistente, lanza TRANSICION_INVALIDA.
-- p_actor (correo del admin) lo pone el servidor desde la sesión.
create function public.cambiar_estado_pqr(
  p_radicado text,
  p_nuevo public.estado_pqr,
  p_actor text,
  p_respuesta text default null
)
returns public.estado_pqr
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_estado public.estado_pqr;
  v_respuesta text := nullif(btrim(p_respuesta), '');
  v_permitido boolean;
begin
  -- La fila queda bloqueada: dos respuestas a la vez no pueden pasar ambas.
  select id, estado
  into v_id, v_estado
  from public.pqr
  where radicado = p_radicado
  for update;

  if not found then
    raise exception 'TRANSICION_INVALIDA';
  end if;

  v_permitido := case
    when v_estado = 'recibida' and p_nuevo = 'en_tramite' then true
    when v_estado in ('recibida', 'en_tramite') and p_nuevo = 'respondida'
      then v_respuesta is not null
    when v_estado = 'respondida' and p_nuevo = 'cerrada' then true
    else false
  end;

  -- "is not true" también rechaza un p_nuevo nulo.
  if v_permitido is not true then
    raise exception 'TRANSICION_INVALIDA';
  end if;

  update public.pqr
  set
    estado = p_nuevo,
    respuesta = case when p_nuevo = 'respondida' then v_respuesta else respuesta end,
    respondida_en = case when p_nuevo = 'respondida' then now() else respondida_en end,
    respondida_por = case when p_nuevo = 'respondida' then p_actor else respondida_por end
  where id = v_id;

  return p_nuevo;
end;
$$;

comment on function public.cambiar_estado_pqr(text, public.estado_pqr, text, text) is
  'Cambia el estado de una PQR y, al responder, guarda la respuesta y quién la dio.';

-- ---------------------------------------------------------------------------
-- Seguridad: RLS sin políticas y permisos solo para service_role
-- ---------------------------------------------------------------------------
alter table public.pqr enable row level security;

revoke all on table public.pqr from anon, authenticated;
revoke all on sequence public.pqr_consecutivo from anon, authenticated;
revoke all on function public.generar_radicado_pqr() from public, anon, authenticated;
revoke all on function public.cambiar_estado_pqr(text, public.estado_pqr, text, text)
  from public, anon, authenticated;

grant all on table public.pqr to service_role;
grant all on sequence public.pqr_consecutivo to service_role;
grant execute on function public.generar_radicado_pqr() to service_role;
grant execute on function public.cambiar_estado_pqr(text, public.estado_pqr, text, text)
  to service_role;
