-- Selección provisional para la demo; la clienta la cambiará desde el panel.
-- Se ejecuta después de la migración 0003_destacados_y_nuevos.sql.

-- Productos destacados (orden 1 a 8)
update public.productos set destacado = true, orden_destacado = 1 where slug = 'cloro-granulado-70';
update public.productos set destacado = true, orden_destacado = 2 where slug = 'acido-muriatico';
update public.productos set destacado = true, orden_destacado = 3 where slug = 'hipoclorito-de-sodio-5-25';
update public.productos set destacado = true, orden_destacado = 4 where slug = 'jabon-de-loza-liquido';
update public.productos set destacado = true, orden_destacado = 5 where slug = 'ambientador-para-pisos';
update public.productos set destacado = true, orden_destacado = 6 where slug = 'desengrasante-domestico';
update public.productos set destacado = true, orden_destacado = 7 where slug = 'alkalos-corrector-de-ph';
update public.productos set destacado = true, orden_destacado = 8 where slug = 'varsol';

-- Recién llegados (orden 1 a 8)
update public.productos set nuevo = true, orden_destacado = 1 where slug = 'esencia-aromatica';
update public.productos set nuevo = true, orden_destacado = 2 where slug = 'home-spray';
update public.productos set nuevo = true, orden_destacado = 3 where slug = 'kit-de-difusor-de-varillas-con-fragancia';
update public.productos set nuevo = true, orden_destacado = 4 where slug = 'perfumante-para-telas';
update public.productos set nuevo = true, orden_destacado = 5 where slug = 'shampoo-para-auto';
update public.productos set nuevo = true, orden_destacado = 6 where slug = 'limpiavidrios';
update public.productos set nuevo = true, orden_destacado = 7 where slug = 'espuma-para-jacuzzi';
update public.productos set nuevo = true, orden_destacado = 8 where slug = 'glicerina';

-- Verificación: deben salir 16 filas, 8 destacadas y 8 nuevas.
select slug, destacado, nuevo, orden_destacado
from public.productos
where destacado or nuevo
order by destacado desc, orden_destacado;
