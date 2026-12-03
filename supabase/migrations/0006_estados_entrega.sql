-- Estados de entrega de un pedido. Van en una migración aparte porque Postgres
-- no permite usar un valor nuevo de un enum en la misma transacción que lo crea.

alter type public.estado_pedido add value 'enviado';
alter type public.estado_pedido add value 'entregado';
