-- Pedidos: pedidos, sus ítems (copia de lo comprado) y la auditoría de cambios de estado.
-- Incluye los tipos enumerados y generar_numero_pedido() (AQ-AAAA-000001, año de Bogotá).
-- Ninguna tabla es accesible para anon ni authenticated: solo el código de servidor (service_role).

-- ---------------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------------
create type public.estado_pedido as enum (
  'pendiente_pago',
  'pagado',
  'enviado_a_ribisoft',
  'error_envio_ribisoft',
  'vencido',
  'cancelado'
);

create type public.metodo_entrega as enum (
  'domicilio',
  'recoger_en_tienda',
  'envio_otra_ciudad'
);

create type public.tipo_documento as enum ('CC', 'CE', 'NIT');

comment on type public.estado_pedido is
  'Ciclo de vida del pedido. Solo pasa a pagado desde el panel, por una persona autorizada.';
comment on type public.metodo_entrega is
  'Cómo recibe el comprador su pedido.';
comment on type public.tipo_documento is
  'Tipo de documento del comprador. CC, CE y NIT equivalen a los códigos 13, 22 y 31 de Ribisoft.';

-- ---------------------------------------------------------------------------
-- Número de pedido
-- ---------------------------------------------------------------------------
create sequence public.pedido_consecutivo;

-- El año se toma en hora de Bogotá para que un pedido hecho de noche
-- el 31 de diciembre no quede con el año siguiente (UTC).
create function public.generar_numero_pedido()
returns text
language sql
volatile
set search_path = ''
as $$
  select 'AQ-'
    || to_char(now() at time zone 'America/Bogota', 'YYYY')
    || '-'
    || lpad(nextval('public.pedido_consecutivo')::text, 6, '0');
$$;

comment on function public.generar_numero_pedido() is
  'Devuelve el siguiente número de pedido, por ejemplo AQ-2026-000001.';

-- ---------------------------------------------------------------------------
-- pedidos
-- ---------------------------------------------------------------------------
create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default public.generar_numero_pedido(),
  estado public.estado_pedido not null default 'pendiente_pago',

  -- Comprador
  tipo_documento public.tipo_documento not null,
  numero_documento text not null,
  nombre text not null,
  email text not null,
  telefono text not null,

  -- Entrega
  metodo_entrega public.metodo_entrega not null,
  departamento text,
  ciudad text,
  id_departamento_ribi text,
  id_ciudad_ribi text,
  direccion text,
  indicaciones text,
  zona text,

  -- Valores (COP, sin decimales)
  subtotal_cop integer not null,
  domicilio_cop integer not null default 0,
  total_cop integer not null,

  -- Pago
  vence_en timestamptz not null,
  pagado_en timestamptz,
  pagado_por uuid,

  -- Ribisoft
  ribi_numero text,
  ribi_enviado_en timestamptz,
  ribi_ultimo_error text,

  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint pedidos_subtotal_cop_no_negativo check (subtotal_cop >= 0),
  constraint pedidos_domicilio_cop_no_negativo check (domicilio_cop >= 0),
  constraint pedidos_total_cop_no_negativo check (total_cop >= 0),
  constraint pedidos_total_coincide check (total_cop = subtotal_cop + domicilio_cop),
  constraint pedidos_entrega_con_direccion check (
    metodo_entrega not in ('domicilio', 'envio_otra_ciudad')
    or (direccion is not null and ciudad is not null)
  )
);

comment on table public.pedidos is
  'Pedido de un comprador. Los montos se calculan en el servidor con los precios de la base de datos.';
comment on column public.pedidos.numero is
  'Número visible para el comprador, generado por generar_numero_pedido().';
comment on column public.pedidos.id_departamento_ribi is
  'Identificador del departamento en Ribisoft, para enviar el pedido.';
comment on column public.pedidos.id_ciudad_ribi is
  'Identificador de la ciudad en Ribisoft, para enviar el pedido.';
comment on column public.pedidos.indicaciones is
  'Indicaciones adicionales del comprador para la entrega.';
comment on column public.pedidos.zona is
  'Zona de entrega usada para calcular el domicilio.';
comment on column public.pedidos.subtotal_cop is
  'Suma de los subtotales de los ítems, con IVA incluido, en COP.';
comment on column public.pedidos.domicilio_cop is
  'Costo del domicilio en COP; 0 si no aplica.';
comment on column public.pedidos.total_cop is
  'Total a pagar en COP. Siempre es subtotal_cop + domicilio_cop.';
comment on column public.pedidos.vence_en is
  'Fecha límite para pagar; pasada esa fecha el pedido puede pasar a vencido.';
comment on column public.pedidos.pagado_en is
  'Momento en que una persona autorizada confirmó el pago en el panel.';
comment on column public.pedidos.pagado_por is
  'Usuario del panel que confirmó el pago.';
comment on column public.pedidos.ribi_numero is
  'Número del documento en Ribisoft una vez enviado el pedido.';
comment on column public.pedidos.ribi_enviado_en is
  'Momento en que el pedido se envió correctamente a Ribisoft.';
comment on column public.pedidos.ribi_ultimo_error is
  'Último error devuelto por Ribisoft al intentar enviar el pedido.';

create index pedidos_estado_idx on public.pedidos (estado);
create index pedidos_creado_en_idx on public.pedidos (creado_en);

create trigger pedidos_set_actualizado_en
  before update on public.pedidos
  for each row execute function public.set_actualizado_en();

-- ---------------------------------------------------------------------------
-- pedido_items
-- ---------------------------------------------------------------------------
create table public.pedido_items (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  variante_id uuid references public.variantes (id) on delete set null,

  -- Copia de los datos al momento de la compra
  codigo_ribi text not null,
  nombre_producto text not null,
  presentacion text not null,
  aroma text,
  precio_unitario_cop integer not null,
  iva_porcentaje numeric(5, 2),

  cantidad integer not null,
  subtotal_cop integer not null,
  creado_en timestamptz not null default now(),

  constraint pedido_items_precio_unitario_cop_no_negativo check (precio_unitario_cop >= 0),
  constraint pedido_items_subtotal_cop_no_negativo check (subtotal_cop >= 0),
  constraint pedido_items_cantidad_positiva check (cantidad > 0),
  constraint pedido_items_subtotal_coincide check (subtotal_cop = precio_unitario_cop * cantidad)
);

comment on table public.pedido_items is
  'Líneas de un pedido. Copia código, nombre y precio al comprar, para que el pedido no cambie si el catálogo cambia.';
comment on column public.pedido_items.variante_id is
  'Variante comprada. Pasa a null si la variante se elimina; la copia de datos conserva el historial.';
comment on column public.pedido_items.precio_unitario_cop is
  'Precio unitario con IVA incluido, en COP, vigente al momento de la compra.';
comment on column public.pedido_items.subtotal_cop is
  'precio_unitario_cop * cantidad, en COP.';

create index pedido_items_pedido_id_idx on public.pedido_items (pedido_id);

-- ---------------------------------------------------------------------------
-- pedido_eventos
-- ---------------------------------------------------------------------------
create table public.pedido_eventos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  estado_anterior public.estado_pedido,
  estado_nuevo public.estado_pedido not null,
  actor text not null,
  nota text,
  creado_en timestamptz not null default now()
);

comment on table public.pedido_eventos is
  'Auditoría de cambios de estado de un pedido. Solo se insertan filas; nunca se editan.';
comment on column public.pedido_eventos.estado_anterior is
  'Null en el evento que crea el pedido.';
comment on column public.pedido_eventos.actor is
  'Quién hizo el cambio: ''sistema'' o el correo del usuario del panel.';

create index pedido_eventos_pedido_id_idx on public.pedido_eventos (pedido_id);

-- ---------------------------------------------------------------------------
-- Seguridad: RLS y permisos (solo service_role)
-- ---------------------------------------------------------------------------
alter table public.pedidos enable row level security;
alter table public.pedido_items enable row level security;
alter table public.pedido_eventos enable row level security;

-- Sin políticas para anon ni authenticated: no ven ni escriben nada.
revoke all on table public.pedidos from anon, authenticated;
revoke all on table public.pedido_items from anon, authenticated;
revoke all on table public.pedido_eventos from anon, authenticated;
revoke all on sequence public.pedido_consecutivo from anon, authenticated;

-- Las funciones son ejecutables por PUBLIC por defecto; esta consumiría números.
revoke all on function public.generar_numero_pedido() from public, anon, authenticated;
grant execute on function public.generar_numero_pedido() to service_role;

grant all on table public.pedidos to service_role;
grant all on table public.pedido_items to service_role;
grant all on table public.pedido_eventos to service_role;
grant all on sequence public.pedido_consecutivo to service_role;
