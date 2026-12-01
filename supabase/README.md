# Migraciones de Supabase

Se aplican en orden, de principio a fin, en el SQL Editor de Supabase, después de la revisión.

- `0001_catalogo.sql`: `set_actualizado_en()`, tablas `lineas`, `productos` y `variantes`, con RLS y lectura pública solo de lo activo y publicado.
- `0002_pedidos.sql`: tipos `estado_pedido`, `metodo_entrega` y `tipo_documento`, `generar_numero_pedido()` y tablas `pedidos`, `pedido_items` y `pedido_eventos`. Solo `service_role` accede a ellas.

Nadie aplica migraciones por su cuenta: las aplica una persona tras la revisión.
