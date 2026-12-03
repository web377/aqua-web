import { after } from "next/server";
import { business } from "@content/business";
import { correosPedidoCreado } from "@/lib/correo/eventos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { validarEntradaPedido } from "@/lib/pedidos/validar-entrada";
import { verificarTurnstile } from "@/lib/pedidos/turnstile";

// Nunca se cachea: crea un pedido a partir del cuerpo enviado.
const SIN_CACHE = { "Cache-Control": "no-store" };

const PREFIJO_CARRITO_INVALIDO = "CARRITO_INVALIDO:";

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

  const envio = d.entrega.metodo === "envio_otra_ciudad" ? d.entrega : null;

  let data: unknown;
  let error: { code?: string; message: string } | null;
  let esNuevo = false;
  try {
    const supabase = crearClienteServidor();
    // crear_pedido devuelve el pedido existente cuando la clave se repite y no lo
    // distingue: se mira antes. Si no se puede saber, no se envían correos, para
    // no repetirlos.
    const previo = await supabase
      .from("pedidos")
      .select("id", { count: "exact", head: true })
      .eq("clave_idempotencia", d.claveIdempotencia);
    esNuevo = !previo.error && previo.count === 0;

    ({ data, error } = await supabase.rpc("crear_pedido", {
      p: {
        clave_idempotencia: d.claveIdempotencia,
        tipo_documento: d.tipoDocumento,
        numero_documento: d.numeroDocumento,
        nombre: d.nombre,
        email: d.email,
        telefono: d.telefono,
        metodo_entrega: d.entrega.metodo,
        departamento: envio?.departamento ?? null,
        ciudad: envio?.ciudad ?? null,
        id_departamento_ribi: envio?.departamentoId ?? null,
        id_ciudad_ribi: envio?.ciudadId ?? null,
        direccion: envio?.direccion ?? null,
        indicaciones: envio?.indicaciones ?? null,
        zona: null,
        lineas: d.lineas,
        // El domicilio por zona se conecta con el mapa; por ahora no aplica.
        tarifa_domicilio: null,
        domicilio_gratis_desde: business.domicilioGratisDesde,
      },
    }));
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
  if (esNuevo) after(() => correosPedidoCreado(numero));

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
