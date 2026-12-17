import { describe, expect, it } from "vitest";
import {
  correoPedidoAviso,
  correoReembolsoAviso,
  correoPedidoCreado,
  correoPedidoEnviado,
  correoPqrAviso,
  correoPqrRespuesta,
  enlacePanel,
  escaparHtml,
} from "./plantillas";

const MALICIOSO = `<img src=x onerror="a('b')"> & fin`;

describe("correoReembolsoAviso", () => {
  it("lleva el número, el motivo y el aviso de no despachar, sin datos del cliente", () => {
    const correo = correoReembolsoAviso({
      numero: "AQ-2026-000001",
      motivo: "Pago rechazado",
      enlace: "https://tienda.test/admin/pedidos/AQ-2026-000001",
    });
    expect(correo.asunto).toBe("Reembolso automático del pedido AQ-2026-000001");
    for (const texto of [correo.texto, correo.html]) {
      expect(texto).toContain("Pago rechazado");
      expect(texto).toContain(
        "Mercado Pago devolvió el dinero al cliente. No hay que despachar este pedido.",
      );
    }
  });

  it("sin SITE_URL pide revisarlo en el panel y escapa el motivo", () => {
    const correo = correoReembolsoAviso({ numero: "AQ-2026-000001", motivo: MALICIOSO, enlace: null });
    expect(correo.texto).toContain("Revísalo en el panel.");
    expect(correo.html).not.toContain("<img");
  });
});

describe("escaparHtml", () => {
  it("escapa los cinco caracteres especiales", () => {
    expect(escaparHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });
});

describe("los datos del usuario van escapados en el HTML", () => {
  const sinEtiquetas = (html: string) => {
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt; &amp; fin");
  };

  it("en la guía o nota del envío", () => {
    const correo = correoPedidoEnviado("AQ-2026-000001", MALICIOSO);
    sinEtiquetas(correo.html);
    // En texto plano va tal cual.
    expect(correo.texto).toContain(MALICIOSO);
  });

  it("en la respuesta a una PQR, conservando los saltos de línea", () => {
    sinEtiquetas(correoPqrRespuesta("PQR-2026-000001", MALICIOSO).html);
    expect(correoPqrRespuesta("PQR-2026-000001", "uno\r\ndos").html).toContain(
      "uno<br>dos",
    );
  });

  it("en los nombres de producto", () => {
    sinEtiquetas(
      correoPedidoCreado({
        numero: "AQ-2026-000001",
        metodoEntrega: "recoger_en_tienda",
        items: [
          { nombre: MALICIOSO, presentacion: "Galón", aroma: null, cantidad: 1, subtotalCop: 1000 },
        ],
        domicilioCop: 0,
        totalCop: 1000,
        enlaceConsulta: null,
      }).html,
    );
  });
});

describe("contenido de los correos", () => {
  it("el del pedido lleva número, productos, total y el aviso de pago", () => {
    const correo = correoPedidoCreado({
      numero: "AQ-2026-000007",
      metodoEntrega: "recoger_en_tienda",
      items: [
        { nombre: "Cloro", presentacion: "Galón", aroma: null, cantidad: 2, subtotalCop: 30000 },
      ],
      domicilioCop: 0,
      totalCop: 30000,
      enlaceConsulta: "https://ejemplo.co/consultar-pedido",
    });
    for (const version of [correo.html, correo.texto]) {
      expect(version).toContain("AQ-2026-000007");
      expect(version).toContain("2 × Cloro · Galón");
      expect(version).toContain("30.000");
      expect(version).toContain("link de pago por WhatsApp");
      expect(version).toContain("24 horas");
      expect(version).toContain("https://ejemplo.co/consultar-pedido");
    }
  });

  it("los avisos internos llevan número y enlace", () => {
    const pedido = correoPedidoAviso({
      numero: "AQ-2026-000007",
      totalCop: 30000,
      enlace: "https://ejemplo.co/admin/pedidos/AQ-2026-000007",
    });
    expect(pedido.texto).toContain("https://ejemplo.co/admin/pedidos/AQ-2026-000007");
    expect(pedido.html).toContain('href="https://ejemplo.co/admin/pedidos/AQ-2026-000007"');
    expect(
      correoPqrAviso({ radicado: "PQR-2026-000001", tipo: "Queja", enlace: null }).texto,
    ).toContain("Revísala en el panel.");
  });

  it("sin nota no menciona guía", () => {
    expect(correoPedidoEnviado("AQ-2026-000001", null).texto).not.toContain("Guía");
  });
});

describe("enlacePanel", () => {
  it("une la dirección del sitio con la ruta", () => {
    expect(enlacePanel("https://ejemplo.co/", "/admin")).toBe("https://ejemplo.co/admin");
  });

  it("sin dirección web no hay enlace", () => {
    for (const base of [undefined, "", "ejemplo.co", "javascript:alert(1)"]) {
      expect(enlacePanel(base, "/admin")).toBeNull();
    }
  });
});
