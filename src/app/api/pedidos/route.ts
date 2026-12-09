import { after } from "next/server";
import { business } from "@content/business";
import { correosPedidoCreado } from "@/lib/correo/eventos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { idDeSesion } from "@/lib/cuenta/acceso";
import { cotizarZona } from "@/lib/domicilio/zonas";
import { ErrorSinCobertura, parametrosCrearPedido } from "@/lib/pedidos/parametros";
import { validarEntradaPedido } from "@/lib/pedidos/validar-entrada";
import { verificarTurnstile } from "@/lib/pedidos/turnstile";

// Nunca se cachea: crea un pedido a partir del cuerpo enviado.
const SIN_CACHE = { "Cache-Control": "no-store" };

const PREFIJO_CARRITO_INVALIDO = "CARRITO_INVALIDO:";
const MAXIMO_PEDIDOS_POR_HORA = 5;

function responder(cuerpo: object, status: number) {
  return Response.json(cuerpo, { status, headers: SIN_CACHE });
}

// Crea un pedido pendiente_pago. Los precios y el total salen de la base de
// datos (función crear_pedido), nunca del cuerpo. No se registran datos
// personales ni el cuerpo: en logs solo va el código del error.
export async function POST(request: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return responder({ error: "datos_invalidos", campo: "cuerpo" }, 400);
  }

  const entrada = validarEntradaPedido(cuerpo);
  if (!entrada.ok) {
    return responder({ error: "datos_invalidos", campo: entrada.campo }, 400);
  }
  const d = entrada.datos;

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  if (!(await verificarTurnstile(d.turnstileToken, ip))) {
    return responder({ error: "verificacion_fallida" }, 403);
  }

  // Límite por correo: que nadie use la tienda para llenarle de correos el
  // buzón a otra persona. El correo no va a los logs.
  try {
    const desde = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error } = await crearClienteServidor()
      .from("pedidos")
      .select("numero", { count: "exact", head: true })
      // ilike sin comodines: igual al correo, sin distinguir mayúsculas.
      .ilike("email", d.email.replace(/[\\%_]/g, "\\$&"))
      .gte("creado_en", desde);
    if (error) throw error;
    if ((count ?? 0) >= MAXIMO_PEDIDOS_POR_HORA) {
      return responder({ error: "demasiados_pedidos" }, 429);
    }
  } catch {
    console.error("pedidos: fallo al contar los pedidos recientes");
    return responder({ error: "no_se_pudo_crear" }, 500);
  }

  // El usuario sale de la sesión; lo que diga el cuerpo no se mira.
  const userId = await idDeSesion();

  let parametros;
  try {
    parametros = parametrosCrearPedido(d, userId, business.domicilioGratisDesde, cotizarZona);
  } catch (e) {
    if (e instanceof ErrorSinCobertura) return responder({ error: "sin_cobertura" }, 422);
    // Sin detalle: el error podría traer las coordenadas.
    console.error("pedidos: fallo al calcular el domicilio");
    return responder({ error: "no_se_pudo_crear" }, 500);
  }

  let data: unknown;
  let error: { code?: string; message: string } | null;
  try {
    ({ data, error } = await crearClienteServidor().rpc("crear_pedido", { p: parametros }));
  } catch {
    console.error("pedidos: fallo al llamar crear_pedido");
    return responder({ error: "no_se_pudo_crear" }, 500);
  }

  if (error) {
    const posicion = error.message.indexOf(PREFIJO_CARRITO_INVALIDO);
    if (posicion !== -1) {
      const codigos = error.message
        .slice(posicion + PREFIJO_CARRITO_INVALIDO.length)
        .split(",")
        .map((codigo) => codigo.trim())
        .filter(Boolean);
      return responder({ error: "carrito_cambio", codigos }, 409);
    }
    // Solo el código del error: el mensaje podría traer datos del comprador.
    console.error("pedidos: error de base de datos", error.code ?? "sin_codigo");
    return responder({ error: "no_se_pudo_crear" }, 500);
  }

  const r = data as {
    numero?: unknown;
    subtotal_cop?: unknown;
    domicilio_cop?: unknown;
    total_cop?: unknown;
    nuevo?: unknown;
  } | null;
  if (
    !r ||
    typeof r.numero !== "string" ||
    typeof r.subtotal_cop !== "number" ||
    typeof r.domicilio_cop !== "number" ||
    typeof r.total_cop !== "number"
  ) {
    console.error("pedidos: respuesta inesperada de crear_pedido");
    return responder({ error: "no_se_pudo_crear" }, 500);
  }

  // Después de responder: el comprador no espera al servidor de correo.
  const { numero } = r;
  // Si la clave se repitió, el pedido ya existía y sus correos ya salieron.
  if (r.nuevo === true) after(() => correosPedidoCreado(numero));

  return responder(
    {
      numero: r.numero,
      subtotalCop: r.subtotal_cop,
      domicilioCop: r.domicilio_cop,
      totalCop: r.total_cop,
    },
    201,
  );
}
