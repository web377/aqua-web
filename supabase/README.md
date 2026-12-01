# Migraciones de Supabase

Se aplican en orden, de principio a fin, en el SQL Editor de Supabase, después de la revisión.

- `0001_catalogo.sql`: `set_actualizado_en()`, tablas `lineas`, `productos` y `variantes`, con RLS y lectura pública solo de lo activo y publicado.
- `0002_pedidos.sql`: tipos `estado_pedido`, `metodo_entrega` y `tipo_documento`, `generar_numero_pedido()` y tablas `pedidos`, `pedido_items` y `pedido_eventos`. Solo `service_role` accede a ellas.

- `0003_destacados_y_nuevos.sql`: columnas `destacado`, `nuevo` y `orden_destacado` en `productos`.
- `seeds/inicio-demo.sql`: selección provisional de destacados y nuevos para la demo; se ejecuta después de 0003.

Nadie aplica migraciones por su cuenta: las aplica una persona tras la revisión.
