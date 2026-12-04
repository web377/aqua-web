import { revalidateTag } from "next/cache";
import { alertarSincronizacionAtrasada } from "@/lib/correo/alertas";
import { autorizadoCron } from "@/lib/precios/cron";
import { sincronizarPrecios } from "@/lib/precios/ejecutar";
import { atrasoDeSincronizacion } from "@/lib/ribi/avisos";
import { revisarInterrumpidos } from "@/lib/ribi/envio-pedido";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Lo llama el cron de Vercel (vercel.json). La respuesta solo lleva cifras.
export async function GET(request: Request) {
  if (!autorizadoCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "NO_AUTORIZADO" }, { status: 401 });
  }

  await revisarInterrumpidos();

  // Antes de sincronizar: así se nota que las ejecuciones anteriores no salieron
  // (o no corrieron), aunque la de hoy funcione.
  const atraso = await atrasoDeSincronizacion(crearClienteServidor());
  if (atraso) await alertarSincronizacionAtrasada(atraso.ultimaExitosa);

  const resultado = await sincronizarPrecios("aplicacion", "cron");
  if (!resultado.ok) {
    return Response.json({ error: resultado.codigo }, { status: 500 });
  }
  // Sin servir lo viejo: los precios nuevos valen desde la siguiente visita.
  revalidateTag("catalogo", { expire: 0 });
  const { cambios, retenidos, sinPrecio, faltantes, desactivacionesRetenidas } =
    resultado.calculo;
  return Response.json({
    actualizados: cambios.length,
    retenidos: retenidos.length,
    sinPrecio: sinPrecio.length,
    faltantes: faltantes.length,
    desactivacionesRetenidas: desactivacionesRetenidas.length,
  });
}
