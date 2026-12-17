// Prueba manual de Mercado Pago contra el entorno de pruebas. Usa solo el módulo
// src/lib/pagos/mercadopago y no escribe nada en la base de datos.
//
// Uso:  npm run mp:sandbox -- crear --confirmar-sandbox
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
// Correo ficticio: la order lo pide, pero la prueba no debe llevar datos reales.
const EMAIL_PRUEBA = "comprador-prueba@example.com";

function uso(): never {
  console.error(
    "Uso:\n  npm run mp:sandbox -- crear --confirmar-sandbox\n  npm run mp:sandbox -- consultar <orderId>",
  );
  process.exit(1);
}

async function crear(args: string[]) {
  if (!args.includes("--confirmar-sandbox")) {
    console.error(
      "Falta --confirmar-sandbox: confirma que las credenciales de .env.local son de PRUEBA.",
    );
    process.exit(1);
  }
  const marca = Date.now();
  const numero = `PRUEBA-${marca}`;
  const { orderId, checkoutUrl } = await crearOrder({
    pedidoId: numero,
    numero,
    totalCop: 1000,
    email: EMAIL_PRUEBA,
    venceEn: new Date(marca + MINUTOS_VIGENCIA * 60_000),
  });
  const inicial = await consultarOrder(orderId);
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
