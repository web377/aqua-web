import { describe, expect, it } from "vitest";
import {
  accionesPermitidas,
  esBusquedaPorDigitos,
  esNumeroDePedido,
  estadoVisible,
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
    const porDefecto = { pestana: "por_confirmar", q: "", pagina: 1 };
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
      pestana: "por_confirmar",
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
    expect(leerFiltros({ pestana: ["todos", "enviados"] }).pestana).toBe("todos");
  });
});

describe("pestañas", () => {
  it('ya no existe "Pagados": una URL antigua cae a la pestaña por defecto', () => {
    expect(leerFiltros({ pestana: "pagados" }).pestana).toBe("por_confirmar");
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
