import { describe, expect, it } from "vitest";
import {
  accionesPermitidas,
  esBusquedaPorDigitos,
  esNumeroDePedido,
  estadoVisible,
  estadoVisibleEnPanel,
  medioDePago,
  textoEstadoMp,
  textoMotivoCancelacion,
  ETIQUETAS_REEMBOLSO,
  tipoDeReembolso,
  interpretarBusqueda,
  leerFiltros,
  leerMotivo,
  mensajeDeErrorDeCambio,
  sugerirNumeros,
  textoDomicilio,
  tiempoRestante,
  urlLista,
} from "./estado-pedido";

const AHORA = new Date("2026-12-02T15:00:00Z");
const en = (minutos: number) =>
  new Date(AHORA.getTime() + minutos * 60_000).toISOString();

describe("estadoVisible", () => {
  it("un pendiente con el plazo cumplido se ve vencido", () => {
    expect(
      estadoVisible({ estado: "pendiente_pago", vence_en: en(-1) }, AHORA),
    ).toBe("vencido");
  });

  it("un pendiente vigente sigue pendiente", () => {
    expect(
      estadoVisible({ estado: "pendiente_pago", vence_en: en(1) }, AHORA),
    ).toBe("pendiente_pago");
    expect(
      estadoVisible({ estado: "pendiente_pago", vence_en: en(0) }, AHORA),
    ).toBe("pendiente_pago");
  });

  it("los demás estados no cambian aunque el plazo haya pasado", () => {
    expect(estadoVisible({ estado: "pagado", vence_en: en(-100) }, AHORA)).toBe(
      "pagado",
    );
  });
});

describe("tiempoRestante", () => {
  it("en horas", () => {
    expect(tiempoRestante(en(18 * 60 + 59), AHORA)).toBe("Vence en 18 h");
    expect(tiempoRestante(en(60), AHORA)).toBe("Vence en 1 h");
  });

  it("en minutos", () => {
    expect(tiempoRestante(en(40), AHORA)).toBe("Vence en 40 min");
    expect(tiempoRestante(en(0.5), AHORA)).toBe("Vence en 1 min");
  });

  it("vencido devuelve null", () => {
    expect(tiempoRestante(en(0), AHORA)).toBeNull();
    expect(tiempoRestante(en(-5), AHORA)).toBeNull();
  });
});

describe("leerFiltros", () => {
  it("acepta valores válidos", () => {
    expect(
      leerFiltros({ pestana: "enviados", q: " AQ-2026-000001 ", pagina: "3" }),
    ).toEqual({ pestana: "enviados", q: "AQ-2026-000001", pagina: 3 });
  });

  it("sin parámetros o con valores inválidos usa los valores por defecto", () => {
    const porDefecto = { pestana: "todos", q: "", pagina: 1 };
    expect(leerFiltros({})).toEqual(porDefecto);
    for (const pagina of ["0", "-1", "1.5", "abc", "9999999999"]) {
      expect(leerFiltros({ pestana: "otra", pagina })).toEqual(porDefecto);
    }
  });

  it("ignora la búsqueda con caracteres prohibidos", () => {
    for (const q of [
      "a,b",
      "123.4",
      "x)or(1",
      "%",
      "*",
      "ana pérez",
      "a@b.co",
      "1".repeat(41),
    ]) {
      expect(leerFiltros({ q }).q).toBe("");
    }
  });

  it("de la URL solo toma un número de pedido completo", () => {
    expect(leerFiltros({ q: "aq-2026-000012" })).toEqual({
      pestana: "todos",
      q: "AQ-2026-000012",
      pagina: 1,
    });
  });

  it("marca como rechazada una búsqueda con dígitos u otro texto", () => {
    for (const q of [
      "1018456789",
      "000012",
      "AQ-",
      "AQ-2026-12",
      "AQ-2026-0000012",
      "AQ-2026-000012x",
      "perez",
    ]) {
      const filtros = leerFiltros({ q });
      expect(filtros.q).toBe("");
      expect(filtros.qRechazada).toBe(true);
    }
  });

  it("sin búsqueda no hay rechazo", () => {
    expect(leerFiltros({}).qRechazada).toBeUndefined();
    expect(leerFiltros({ q: "  " }).qRechazada).toBeUndefined();
  });

  it("si un parámetro llega repetido toma el primero", () => {
    expect(leerFiltros({ pestana: ["enviados", "todos"] }).pestana).toBe("enviados");
  });
});

describe("pestañas", () => {
  it('ya no existe "Pagados": una URL antigua cae a la pestaña por defecto', () => {
    expect(leerFiltros({ pestana: "pagados" }).pestana).toBe("todos");
    expect(leerFiltros({ pestana: "por_despachar" }).pestana).toBe("por_despachar");
  });
});

describe("interpretarBusqueda y urlLista", () => {
  it("distingue número de pedido de dígitos", () => {
    expect(interpretarBusqueda("aq-2026-000001")).toEqual({
      tipo: "numero",
      valor: "AQ-2026-000001",
    });
    expect(interpretarBusqueda("1018456789")).toEqual({
      tipo: "digitos",
      valor: "1018456789",
    });
    expect(interpretarBusqueda("abc")).toBeNull();
    expect(interpretarBusqueda("")).toBeNull();
  });

  it("arma la URL sin parámetros vacíos", () => {
    expect(urlLista({ pestana: "todos", q: "", pagina: 1 })).toBe(
      "/admin/pedidos?pestana=todos",
    );
    expect(urlLista({ pestana: "todos", pagina: 2 })).toBe(
      "/admin/pedidos?pestana=todos&pagina=2",
    );
  });
});

describe("esBusquedaPorDigitos", () => {
  it("acepta de 5 a 15 dígitos", () => {
    expect(esBusquedaPorDigitos("12345")).toBe(true);
    expect(esBusquedaPorDigitos("123456789012345")).toBe(true);
  });

  it("rechaza lo demás", () => {
    for (const q of ["", "1234", "1".repeat(16), "12345a", "123 45", "123-45", "AQ-12345"]) {
      expect(esBusquedaPorDigitos(q)).toBe(false);
    }
  });
});

describe("accionesPermitidas", () => {
  const metodos = ["domicilio", "recoger_en_tienda", "envio_otra_ciudad"] as const;

  it("un pendiente o un vencido se puede confirmar o cancelar", () => {
    for (const metodo of metodos) {
      expect(accionesPermitidas("pendiente_pago", metodo)).toEqual(["confirmar", "cancelar"]);
      expect(accionesPermitidas("vencido", metodo)).toEqual(["confirmar", "cancelar"]);
    }
  });

  it("un pagado con envío o domicilio solo se puede marcar enviado", () => {
    expect(accionesPermitidas("pagado", "domicilio")).toEqual(["enviar"]);
    expect(accionesPermitidas("pagado", "envio_otra_ciudad")).toEqual(["enviar"]);
  });

  it("un pagado que se recoge en tienda solo se puede marcar entregado", () => {
    expect(accionesPermitidas("pagado", "recoger_en_tienda")).toEqual(["entregar"]);
  });

  it("un enviado se puede marcar entregado", () => {
    for (const metodo of metodos) {
      expect(accionesPermitidas("enviado", metodo)).toEqual(["entregar"]);
    }
  });

  it("los demás estados no ofrecen acciones", () => {
    for (const estado of [
      "entregado",
      "cancelado",
    ] as const) {
      for (const metodo of metodos) {
        expect(accionesPermitidas(estado, metodo)).toEqual([]);
      }
    }
  });
});

describe("errores al cambiar de estado", () => {
  it("TRANSICION_INVALIDA pide recargar", () => {
    expect(mensajeDeErrorDeCambio({ message: "TRANSICION_INVALIDA" })).toBe(
      "Este pedido ya cambió de estado. Recarga la página.",
    );
  });

  it("cualquier otro error da un mensaje genérico, sin el texto original", () => {
    const generico = "No pudimos guardar el cambio. Intenta de nuevo.";
    expect(mensajeDeErrorDeCambio({ message: "fila de ana@x.co" })).toBe(generico);
    expect(mensajeDeErrorDeCambio({})).toBe(generico);
  });

  it("solo acepta un número de pedido completo", () => {
    expect(esNumeroDePedido("AQ-2026-000012")).toBe(true);
    for (const numero of ["", "AQ-2026-12", "aq-2026-000012", "AQ-2026-000012 "]) {
      expect(esNumeroDePedido(numero)).toBe(false);
    }
  });

  it("recorta el motivo y rechaza más de 200 caracteres", () => {
    expect(leerMotivo("  ")).toBeNull();
    expect(leerMotivo(" no pagó ")).toBe("no pagó");
    expect(leerMotivo("a".repeat(200))).toHaveLength(200);
    expect(leerMotivo("a".repeat(201))).toBe(false);
    // Un salto de línea cuenta como un carácter aunque llegue como \r\n.
    expect(leerMotivo(`${"a".repeat(198)}\r\nb`)).toHaveLength(200);
  });
});

describe("textoDomicilio", () => {
  it("según el método de entrega", () => {
    expect(textoDomicilio("recoger_en_tienda", 0)).toBe("Recoge en tienda");
    expect(textoDomicilio("envio_otra_ciudad", 0)).toBe("Flete por coordinar");
    expect(textoDomicilio("domicilio", 0)).toBe("Gratis");
    expect(textoDomicilio("domicilio", 8000)).toContain("8.000");
  });
});

describe("sugerirNumeros", () => {
  const pedidos = Array.from({ length: 10 }, (_, i) => ({ numero: `AQ-2026-00012${i}` }));

  it("sugiere por cualquier parte del número, sin importar mayúsculas", () => {
    expect(sugerirNumeros(pedidos, "00123")).toEqual([{ numero: "AQ-2026-000123" }]);
    expect(sugerirNumeros(pedidos, " aq-2026-000124 ")).toEqual([{ numero: "AQ-2026-000124" }]);
  });

  it("pide al menos 2 caracteres y muestra máximo 6", () => {
    expect(sugerirNumeros(pedidos, "A")).toEqual([]);
    expect(sugerirNumeros(pedidos, "aq")).toHaveLength(6);
  });
});

describe("pedidos de Mercado Pago en el panel", () => {
  const vencido = { estado: "pendiente_pago" as const, vence_en: en(-600) };

  it("nunca se ven vencidos: muestran en qué va el pago", () => {
    expect(
      estadoVisibleEnPanel({ ...vencido, mp_order_id: "O1", mp_estado: "creada" }, AHORA),
    ).toBe("esperando_pago_mp");
    expect(
      estadoVisibleEnPanel({ ...vencido, mp_order_id: "O1", mp_estado: "en_proceso" }, AHORA),
    ).toBe("pago_en_verificacion_mp");
  });

  it("los pedidos sin Mercado Pago siguen igual", () => {
    expect(estadoVisibleEnPanel({ ...vencido, mp_order_id: null, mp_estado: null }, AHORA)).toBe(
      "vencido",
    );
    expect(estadoVisibleEnPanel(vencido, AHORA)).toBe("vencido");
    expect(
      estadoVisibleEnPanel(
        { estado: "pendiente_pago", vence_en: en(5), mp_order_id: null },
        AHORA,
      ),
    ).toBe("pendiente_pago");
  });

  it("uno ya resuelto conserva su estado real", () => {
    expect(
      estadoVisibleEnPanel(
        { estado: "cancelado", vence_en: en(-600), mp_order_id: "O1", mp_estado: "vencida" },
        AHORA,
      ),
    ).toBe("cancelado");
  });

  it("no ofrece confirmar el pago, solo cancelar", () => {
    expect(accionesPermitidas("esperando_pago_mp", "domicilio")).toEqual(["cancelar"]);
    expect(accionesPermitidas("pago_en_verificacion_mp", "domicilio")).toEqual(["cancelar"]);
    expect(accionesPermitidas("pendiente_pago", "domicilio", true)).toEqual(["cancelar"]);
    expect(accionesPermitidas("pendiente_pago", "domicilio", false)).toEqual([
      "confirmar",
      "cancelar",
    ]);
  });

  it("traduce los estados de Mercado Pago", () => {
    expect(
      [
        "creada",
        "en_proceso",
        "aprobada",
        "rechazada",
        "vencida",
        "cancelada",
        "reembolsada",
        "reembolso_parcial",
      ].map(textoEstadoMp),
    ).toEqual([
      "Esperando pago",
      "En verificación",
      "Aprobado",
      "Rechazado",
      "Venció sin pago",
      "Cancelado en Mercado Pago",
      "Reembolsado",
      "Reembolso parcial",
    ]);
    expect(textoEstadoMp(null)).toBeNull();
    expect(textoEstadoMp("otro")).toBeNull();
  });

  it("etiquetas de reembolso: texto y tipo según lo devuelto", () => {
    expect(ETIQUETAS_REEMBOLSO.parcial.texto).toBe("Reembolso parcial");
    expect(ETIQUETAS_REEMBOLSO.total.texto).toBe("Reembolsado");
    expect(tipoDeReembolso({ totalCop: 100000, reembolsadoCop: 0 })).toBeNull();
    expect(tipoDeReembolso({ totalCop: 100000, reembolsadoCop: 30000 })).toBe("parcial");
    expect(tipoDeReembolso({ totalCop: 100000, reembolsadoCop: 100000 })).toBe("total");
    expect(tipoDeReembolso({ totalCop: 100000, reembolsadoCop: 0, mpEstado: "reembolso_parcial" })).toBe("parcial");
    expect(tipoDeReembolso({ totalCop: 100000, reembolsadoCop: 0, mpEstado: "reembolsada" })).toBe("total");
    expect(textoMotivoCancelacion("reembolsado")).toBe("Reembolsado desde el panel");
  });

  it("traduce los motivos de cancelación", () => {
    expect(
      ["pago_no_completado", "pago_rechazado", "pago_sin_confirmar", "pago_monto_invalido"].map(
        textoMotivoCancelacion,
      ),
    ).toEqual([
      "El cliente no completó el pago",
      "Pago rechazado",
      "Mercado Pago no confirmó el pago",
      "Monto distinto al total (reembolsado)",
    ]);
    expect(textoMotivoCancelacion(null)).toBeNull();
    expect(textoMotivoCancelacion("texto libre")).toBeNull();
  });

  it("el medio de pago", () => {
    expect(medioDePago({ mp_order_id: "O1", estado: "pendiente_pago" })).toBe("Mercado Pago");
    expect(medioDePago({ mp_order_id: null, estado: "pagado" })).toBe("Confirmado en el panel");
    expect(medioDePago({ mp_order_id: null, estado: "entregado" })).toBe("Confirmado en el panel");
    expect(medioDePago({ mp_order_id: null, estado: "pendiente_pago" })).toBe("Pendiente");
    expect(medioDePago({ estado: "cancelado" })).toBe("Pendiente");
  });

  it("traduce el error de pago solo por Mercado Pago", () => {
    expect(mensajeDeErrorDeCambio({ message: "PAGO_SOLO_POR_MERCADOPAGO" })).toBe(
      "Este pedido se paga con Mercado Pago; su pago se confirma solo.",
    );
  });
});
