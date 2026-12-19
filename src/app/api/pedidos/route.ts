import { after } from "next/server";
import { business } from "@content/business";
import { correosPedidoCreado } from "@/lib/correo/eventos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { idDeSesion } from "@/lib/cuenta/acceso";
import { cotizarZona } from "@/lib/domicilio/zonas";
import { pagosActivos } from "@/lib/pagos/mercadopago/config";
import { cancelarOrder, crearOrder } from "@/lib/pagos/mercadopago/cliente";
import type { ArticuloPedido, DatosComprador } from "@/lib/pagos/mercadopago/comprador";
import { ErrorSinCobertura, parametrosCrearPedido } from "@/lib/pedidos/parametros";
import { validarEntradaPedido } from "@/lib/pedidos/validar-entrada";
import { verificarTurnstile } from "@/lib/pedidos/turnstile";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";
import { validarCarrito } from "@/lib/carrito/validar";

// Nunca se cachea: crea un pedido a partir del cuerpo enviado.
const SIN_CACHE = { "Cache-Control": "no-store" };

const PREFIJO_CARRITO_INVALIDO = "CARRITO_INVALIDO:";
const MAXIMO_PEDIDOS_POR_HORA = 5;
/** Plazo para pagar en Mercado Pago; la order vence a los 15 minutos. */
const MINUTOS_PARA_PAGAR = 15;

function responder(cuerpo: object, status: number) {
  return Response.json(cuerpo, { status, headers: SIN_CACHE });
}

// Productos del pedido tal como quedaron en la base de datos (precio y cantidad
// del servidor). Si no se pueden leer, devuelve undefined y la order va con un
// ítem único: es solo para mejorar el antifraude, nunca debe frenar el pago.
async function leerArticulos(numero: string): Promise<ArticuloPedido[] | undefined> {
  try {
    const { data, error } = await crearClienteServidor()
      .from("pedido_items")
      .select("nombre_producto, presentacion, aroma, precio_unitario_cop, cantidad, pedidos!inner(numero)")
      .eq("pedidos.numero", numero);
    if (error || !data) return undefined;
    return (
      data as {
        nombre_producto: string;
        presentacion: string;
        aroma: string | null;
        precio_unitario_cop: number;
        cantidad: number;
      }[]
    ).map((f) => ({
      nombre: f.nombre_producto,
      presentacion: f.presentacion,
      aroma: f.aroma,
      cantidad: f.cantidad,
      precioUnitarioCop: f.precio_unitario_cop,
    }));
  } catch {
    console.error("pedidos: no se pudieron leer los productos del pedido", numero);
    return undefined;
  }
}

// Crea la order de Mercado Pago del pedido y la registra. Una repetición con la
// misma clave devuelve la misma order: crearOrder y registrar_order_mp son
// idempotentes. Si algo falla, el pedido se cancela para no dejarlo pendiente
// sin forma de pagarse.
async function iniciarPagoMp(p: {
  numero: string;
  totalCop: number;
  subtotalCop: number;
  domicilioCop: number;
  /** Datos del comprador ya validados; viajan a Mercado Pago para el antifraude. */
  comprador: DatosComprador;
  clave: string;
  /** false en una repetición con la misma clave: ahí un fallo no cancela nada. */
  nuevo: boolean;
}) {
  // Una repetición sobre un pedido que ya se cerró (pagado, cancelado, vencido o
  // con el plazo cumplido) no puede volver a cobrarse: el cliente debe empezar
  // un pedido nuevo con otra clave. No se llama a Mercado Pago.
  if (!p.nuevo) {
    try {
      const { data, error } = await crearClienteServidor()
        .from("pedidos")
        .select("estado, vence_en, mp_estado")
        .eq("numero", p.numero)
        .maybeSingle();
      if (error) throw error;
      const fila = data as { estado: string; vence_en: string; mp_estado: string | null } | null;
      // Ya está pagando (efectivo, transferencia): se espera el veredicto de
      // Mercado Pago, sin importar vence_en. El navegador va a la pantalla de espera.
      if (fila?.estado === "pendiente_pago" && fila.mp_estado === "en_proceso") {
        return responder({ error: "pago_en_verificacion", numero: p.numero }, 409);
      }
      if (!fila || fila.estado !== "pendiente_pago" || Date.parse(fila.vence_en) <= Date.now()) {
        return responder({ error: "pedido_cerrado" }, 409);
      }
    } catch {
      console.error("pedidos: no se pudo leer el pedido repetido", p.numero);
      return responder({ error: "pago_no_disponible" }, 502);
    }
  }

  let orderId: string | null = null;
  try {
    const venceEn = new Date(Date.now() + MINUTOS_PARA_PAGAR * 60_000);
    const order = await crearOrder({
      pedidoId: p.clave,
      numero: p.numero,
      totalCop: p.totalCop,
      comprador: p.comprador,
      articulos: await leerArticulos(p.numero),
      domicilioCop: p.domicilioCop,
      venceEn,
      tokenRetorno: p.clave,
    });
    orderId = order.orderId;
    const { error } = await crearClienteServidor().rpc("registrar_order_mp", {
      p_numero: p.numero,
      p_mp_order_id: order.orderId,
      p_vence_en: venceEn.toISOString(),
    });
    if (error) throw error;
    return responder(
      {
        numero: p.numero,
        subtotalCop: p.subtotalCop,
        domicilioCop: p.domicilioCop,
        totalCop: p.totalCop,
        checkoutUrl: order.checkoutUrl,
      },
      201,
    );
  } catch (e) {
    // Solo el número y un código: el error podría traer datos del comprador.
    const code = (e as { code?: unknown } | null)?.code;
    console.error("pedidos: no se pudo iniciar el pago", p.numero, typeof code === "string" ? code : "sin_codigo");
    // En una repetición el pedido ya existía (y quizá ya tiene su order): un fallo
    // aquí no debe cancelarlo ni anular nada.
    if (!p.nuevo) return responder({ error: "pago_no_disponible" }, 502);
    // Si la order llegó a crearse pero no a registrarse, se anula para que nadie
    // pueda pagarla sin que el pedido lo sepa.
    if (orderId) await cancelarOrder(orderId).catch(() => undefined);
    try {
      const { error } = await crearClienteServidor().rpc("cambiar_estado_pedido", {
        p_numero: p.numero,
        p_nuevo: "cancelado",
        p_admin: null,
        p_actor: "sistema",
        p_nota: "No se pudo iniciar el pago en Mercado Pago",
      });
      if (error) throw error;
    } catch {
      console.error("pedidos: no se pudo cancelar el pedido sin pago", p.numero);
    }
    return responder({ error: "pago_no_disponible" }, 502);
  }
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

  // Mínimo para pagar en línea, con los precios del servidor (nunca los del
  // navegador). Va antes de crear el pedido para no dejar pedidos ni huecos en la
  // numeración. Si el catálogo no responde se sigue: crear_pedido valida igual
  // los precios y el mínimo es una regla comercial, no de seguridad.
  if (pagosActivos(process.env) && d.entrega.metodo !== "envio_otra_ciudad") {
    try {
      const { productos } = await obtenerCatalogo();
      const { subtotalCop } = validarCarrito(productos, d.lineas);
      if (subtotalCop < business.pagoEnLineaMinimo) {
        return responder({ error: "monto_minimo" }, 422);
      }
    } catch {
      console.error("pedidos: no se pudo revisar el mínimo de pago en línea");
    }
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

  const { numero } = r;
  const totalCop = r.total_cop;

  // Con Mercado Pago los correos salen al confirmarse el pago, no al crear el pedido.
  if (pagosActivos(process.env) && d.entrega.metodo !== "envio_otra_ciudad") {
    return await iniciarPagoMp({
      numero,
      totalCop,
      subtotalCop: r.subtotal_cop,
      domicilioCop: r.domicilio_cop,
      comprador: {
        email: d.email,
        nombre: d.nombre,
        tipoDocumento: d.tipoDocumento,
        numeroDocumento: d.numeroDocumento,
        telefono: d.telefono,
      },
      clave: d.claveIdempotencia,
      nuevo: r.nuevo === true,
    });
  }

  // Después de responder: el comprador no espera al servidor de correo.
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
