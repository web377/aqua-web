// Prueba manual de Mercado Pago contra el entorno de pruebas. Usa solo el módulo
// src/lib/pagos/mercadopago y no escribe nada en la base de datos.
//
// Uso:  npm run mp:sandbox -- crear --confirmar-sandbox [--email <correo>] [--monto <1000-50000>]
//       npm run mp:sandbox -- consultar <orderId>
//
// Debe correrse con las credenciales de PRUEBA en .env.local (MP_PAGOS_ACTIVO=true).
// El script lleva --conditions=react-server para que "server-only" no lance fuera
// de Next.

import {
  consultarOrder,
  crearOrder,
  diagnosticoOrder,
} from "../src/lib/pagos/mercadopago/cliente.ts";

const MINUTOS_VIGENCIA = 15;
// Correo ficticio por defecto: la order lo pide, pero la prueba no debe llevar datos reales.
const EMAIL_PRUEBA = "comprador-prueba@example.com";
const MONTO_MINIMO = 1000;
const MONTO_MAXIMO = 50_000;

function uso(): never {
  console.error(
    "Uso:\n  npm run mp:sandbox -- crear --confirmar-sandbox [--email <correo>] [--monto <1000-50000>]\n  npm run mp:sandbox -- consultar <orderId>",
  );
  process.exit(1);
}

/** Valor que sigue a una opción, o undefined si no está; sale con error si la opción queda sin valor. */
function opcion(args: string[], nombre: string): string | undefined {
  const i = args.indexOf(nombre);
  if (i === -1) return undefined;
  const valor = args[i + 1];
  if (valor === undefined || valor.startsWith("--")) {
    console.error(`Falta el valor de ${nombre}.`);
    process.exit(1);
  }
  return valor;
}

async function crear(args: string[]) {
  if (!args.includes("--confirmar-sandbox")) {
    console.error(
      "Falta --confirmar-sandbox: confirma que las credenciales de .env.local son de PRUEBA.",
    );
    process.exit(1);
  }
  const emailArg = opcion(args, "--email");
  // Validación básica; el correo no se imprime en ningún mensaje.
  if (emailArg !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailArg)) {
    console.error("--email no tiene formato de correo.");
    process.exit(1);
  }
  const montoArg = opcion(args, "--monto");
  const monto = montoArg === undefined ? MONTO_MINIMO : Number(montoArg);
  if (!/^\d+$/.test(montoArg ?? "0") || monto < MONTO_MINIMO || monto > MONTO_MAXIMO) {
    console.error(`--monto debe ser un entero en COP entre ${MONTO_MINIMO} y ${MONTO_MAXIMO}.`);
    process.exit(1);
  }
  const marca = Date.now();
  const numero = `PRUEBA-${marca}`;
  const { orderId, checkoutUrl } = await crearOrder({
    pedidoId: numero,
    numero,
    totalCop: monto,
    // Datos ficticios de prueba: nunca el documento ni el celular de una persona real.
    comprador: {
      email: emailArg ?? EMAIL_PRUEBA,
      nombre: "Comprador Prueba",
      tipoDocumento: "CC",
      numeroDocumento: "1000000000",
      telefono: "3000000000",
    },
    venceEn: new Date(marca + MINUTOS_VIGENCIA * 60_000),
    tokenRetorno: numero,
  });
  const inicial = await consultarOrder(orderId);
  console.log(`monto:       ${monto} COP`);
  console.log(`orderId:     ${orderId}`);
  console.log(`checkoutUrl: ${checkoutUrl}`);
  console.log(`estado:      ${inicial.estado} (monto ${inicial.montoCop ?? "sin pago"})`);
}

async function consultar(args: string[]) {
  const orderId = args[0];
  if (!orderId || orderId.startsWith("--")) uso();
  const resultado = await consultarOrder(orderId);
  console.log("Resultado del módulo:", resultado);
  console.log("Respuesta cruda (solo estos campos):", await diagnosticoOrder(orderId));
}

const [comando, ...resto] = process.argv.slice(2);
try {
  if (comando === "crear") await crear(resto);
  else if (comando === "consultar") await consultar(resto);
  else uso();
} catch (error) {
  // ErrorMercadoPago ya viene sin cuerpos de respuesta, correos ni el token.
  console.error(error instanceof Error ? error.message : "Error desconocido.");
  process.exit(1);
}
