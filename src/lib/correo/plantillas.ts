// Plantillas de los correos: HTML simple con la marca y su versión en texto
// plano. Sin acceso a datos ni envío, para poder probarlas. Imports relativos
// porque vitest no resuelve los alias.

import { business } from "../../../content/business";
import { textoDomicilio, type MetodoEntrega } from "../admin/estado-pedido";
import { formatCOP, formatFechaHora } from "../format";

export type Correo = { asunto: string; html: string; texto: string };

const ENTIDADES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ENTIDADES[c]);
}

/** Enlace a una página del sitio o del panel a partir de SITE_URL; null si falta o no es una URL web. */
export function enlacePanel(
  base: string | undefined,
  ruta: string,
): string | null {
  if (!base || !/^https?:\/\/[^\s/]+/.test(base)) return null;
  return `${base.replace(/\/+$/, "")}${ruta}`;
}

// Todo bloque nace en texto sin escapar; se escapa al pasarlo a HTML, en un solo
// sitio, para que ningún dato quede sin escapar por olvido.
type Bloque =
  | { tipo: "parrafo"; texto: string }
  | { tipo: "lista"; filas: [string, string][] }
  | { tipo: "enlace"; texto: string; url: string };

const parrafo = (texto: string): Bloque => ({ tipo: "parrafo", texto });

function bloqueHtml(bloque: Bloque): string {
  if (bloque.tipo === "parrafo") {
    return `<p style="margin:0 0 16px">${escaparHtml(bloque.texto).replace(/\r?\n/g, "<br>")}</p>`;
  }
  if (bloque.tipo === "enlace") {
    return `<p style="margin:0 0 16px"><a href="${escaparHtml(bloque.url)}" style="color:#0a3871;font-weight:bold">${escaparHtml(bloque.texto)}</a></p>`;
  }
  const filas = bloque.filas
    .map(
      ([nombre, valor]) =>
        `<tr><td style="padding:8px 8px 8px 0;border-bottom:1px solid #e2e8f0">${escaparHtml(nombre)}</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap">${escaparHtml(valor)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 16px">${filas}</table>`;
}

function bloqueTexto(bloque: Bloque): string {
  if (bloque.tipo === "parrafo") return bloque.texto;
  if (bloque.tipo === "enlace") return `${bloque.texto}: ${bloque.url}`;
  return bloque.filas.map(([nombre, valor]) => `- ${nombre}: ${valor}`).join("\n");
}

function armar(asunto: string, titulo: string, bloques: Bloque[]): Correo {
  const { address } = business;
  const pie = [
    business.tradeName,
    `${address.street}, ${address.city}, ${address.region}`,
    `WhatsApp: ${business.salesWhatsapp.display}`,
  ];

  const html = `<!doctype html>
<html lang="es-CO">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escaparHtml(asunto)}</title></head>
<body style="margin:0;padding:16px;background:#f8fafc;color:#0f172a;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
<div style="background:#0a3871;color:#ffffff;padding:16px 24px;font-size:20px;font-weight:bold">${escaparHtml(business.tradeName)}</div>
<div style="padding:24px">
<h1 style="margin:0 0 16px;font-size:20px;color:#0a3871">${escaparHtml(titulo)}</h1>
${bloques.map(bloqueHtml).join("\n")}
</div>
<div style="padding:16px 24px;border-top:1px solid #e2e8f0;color:#475569;font-size:14px">${pie.map(escaparHtml).join("<br>")}</div>
</div>
</body>
</html>`;

  const texto = [titulo, ...bloques.map(bloqueTexto), `--\n${pie.join("\n")}`].join(
    "\n\n",
  );

  return { asunto, html, texto };
}

// ---------------------------------------------------------------------------
// Pedidos
// ---------------------------------------------------------------------------

export type PedidoParaCorreo = {
  numero: string;
  metodoEntrega: MetodoEntrega;
  items: {
    nombre: string;
    presentacion: string;
    aroma: string | null;
    cantidad: number;
    subtotalCop: number;
  }[];
  domicilioCop: number;
  totalCop: number;
  /** Página para consultar el pedido; null si no hay SITE_URL. */
  enlaceConsulta: string | null;
};

export function correoPedidoCreado(pedido: PedidoParaCorreo): Correo {
  const filas: [string, string][] = pedido.items.map((item) => [
    `${item.cantidad} × ${[item.nombre, item.presentacion, item.aroma].filter(Boolean).join(" · ")}`,
    formatCOP(item.subtotalCop),
  ]);
  filas.push(
    ["Domicilio", textoDomicilio(pedido.metodoEntrega, pedido.domicilioCop)],
    ["Total", formatCOP(pedido.totalCop)],
  );
  return armar(
    `Recibimos tu pedido ${pedido.numero}`,
    `Recibimos tu pedido ${pedido.numero}`,
    [
      { tipo: "lista", filas },
      parrafo(
        "Aqua te enviará el link de pago por WhatsApp. El pedido vence en 24 horas si no se paga.",
      ),
      // Sin datos en la dirección: el número y el correo se escriben en la página.
      ...(pedido.enlaceConsulta
        ? [{ tipo: "enlace" as const, texto: "Consultar tu pedido", url: pedido.enlaceConsulta }]
        : []),
    ],
  );
}

export function correoPedidoAviso(aviso: {
  numero: string;
  totalCop: number;
  enlace: string | null;
}): Correo {
  return armar(
    `Pedido nuevo ${aviso.numero}`,
    `Pedido nuevo ${aviso.numero}`,
    [
      parrafo(`Total: ${formatCOP(aviso.totalCop)}`),
      aviso.enlace
        ? { tipo: "enlace", texto: "Ver en el panel", url: aviso.enlace }
        : parrafo("Revísalo en el panel."),
    ],
  );
}

/** Aviso a Aqua: Mercado Pago devolvió el dinero y el pedido no se despacha. */
export function correoReembolsoAviso(aviso: {
  numero: string;
  motivo: string;
  enlace: string | null;
}): Correo {
  return armar(
    `Reembolso automático del pedido ${aviso.numero}`,
    `Reembolso automático del pedido ${aviso.numero}`,
    [
      parrafo(`Motivo: ${aviso.motivo}`),
      parrafo("Mercado Pago devolvió el dinero al cliente. No hay que despachar este pedido."),
      aviso.enlace
        ? { tipo: "enlace", texto: "Ver en el panel", url: aviso.enlace }
        : parrafo("Revísalo en el panel."),
    ],
  );
}

export function correoPagoConfirmado(numero: string): Correo {
  return armar(
    `Pago confirmado: pedido ${numero}`,
    "Confirmamos tu pago",
    [parrafo(`Recibimos el pago de tu pedido ${numero}. Gracias por tu compra.`)],
  );
}

export function correoPedidoEnviado(numero: string, nota: string | null): Correo {
  return armar(`Tu pedido ${numero} fue enviado`, "Tu pedido va en camino", [
    parrafo(`El pedido ${numero} fue enviado.`),
    ...(nota ? [parrafo(`Guía o nota: ${nota}`)] : []),
  ]);
}

// ---------------------------------------------------------------------------
// PQR
// ---------------------------------------------------------------------------

export function correoPqrAcuse(radicado: string): Correo {
  return armar(`Recibimos tu solicitud ${radicado}`, "Recibimos tu solicitud", [
    parrafo(`Tu número de radicado es ${radicado}. Guárdalo para cualquier consulta.`),
    parrafo("Te responderemos a este correo."),
  ]);
}

export function correoPqrAviso(aviso: {
  radicado: string;
  tipo: string;
  enlace: string | null;
}): Correo {
  return armar(`PQR nueva ${aviso.radicado}`, `PQR nueva ${aviso.radicado}`, [
    parrafo(`Tipo: ${aviso.tipo}`),
    aviso.enlace
      ? { tipo: "enlace", texto: "Ver en el panel", url: aviso.enlace }
      : parrafo("Revísala en el panel."),
  ]);
}

export function correoPqrRespuesta(radicado: string, respuesta: string): Correo {
  return armar(
    `Respuesta a tu solicitud ${radicado}`,
    `Respuesta a tu solicitud ${radicado}`,
    [parrafo(respuesta)],
  );
}

// ---------------------------------------------------------------------------
// Alertas de Ribi. Sin datos de clientes: solo número de pedido y códigos.
// ---------------------------------------------------------------------------

const enPanel = (url: string | null): Bloque =>
  url ? { tipo: "enlace", texto: "Ver en el panel", url } : parrafo("Revísalo en el panel.");

export function correoAlertaSincronizacionFallida(alerta: {
  codigo: string;
  enlace: string | null;
}): Correo {
  const titulo = "Falló la sincronización de precios con Ribi";
  return armar(titulo, titulo, [
    parrafo(`Código del error: ${alerta.codigo}`),
    parrafo("No se cambió ningún precio."),
    enPanel(alerta.enlace),
  ]);
}

export function correoAlertaDesactivacionesRetenidas(alerta: {
  cantidad: number;
  enlace: string | null;
}): Correo {
  const titulo = "La sincronización con Ribi retuvo desactivaciones";
  return armar(titulo, titulo, [
    parrafo(
      `${alerta.cantidad} presentaciones figuran inactivas en Ribi (más del 10 %). No se desactivaron.`,
    ),
    parrafo("Los precios y el IVA sí se aplicaron."),
    enPanel(alerta.enlace),
  ]);
}

export function correoAlertaSincronizacionAtrasada(alerta: {
  ultimaExitosa: string | null;
  enlace: string | null;
}): Correo {
  const titulo = "Los precios de Ribi no se están sincronizando";
  return armar(titulo, titulo, [
    parrafo("Pasaron más de 26 horas sin una sincronización exitosa."),
    parrafo(
      alerta.ultimaExitosa
        ? `Última exitosa: ${formatFechaHora(alerta.ultimaExitosa)}`
        : "Todavía no ha habido una exitosa.",
    ),
    enPanel(alerta.enlace),
  ]);
}

export function correoAlertaPedidoRibi(alerta: {
  numero: string;
  codigo: string;
  /** Incluye este; null si no se pudo contar. */
  enError: number | null;
  enlace: string | null;
}): Correo {
  const titulo = `El pedido ${alerta.numero} no quedó bien en Ribi`;
  return armar(titulo, titulo, [
    parrafo(`Código del error: ${alerta.codigo}`),
    ...(alerta.enError === null
      ? []
      : [parrafo(`Pedidos en error en este momento: ${alerta.enError}`)]),
    enPanel(alerta.enlace),
  ]);
}
