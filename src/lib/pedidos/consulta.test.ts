import { describe, expect, it } from "vitest";
import { resumirPedido, validarConsulta, type PedidoConsultado } from "./consulta";

const valida = {
  numero: "AQ-2026-000001",
  email: "persona@ejemplo.co",
  turnstileToken: "token",
};

describe("validarConsulta", () => {
  it("recorta y normaliza el número y el correo", () => {
    expect(
      validarConsulta({
        numero: "  aq-2026-000001 ",
        email: " Persona@Ejemplo.CO ",
        turnstileToken: " token ",
      }),
    ).toEqual({ datos: valida });
  });

  it("rechaza un número de pedido incompleto o con otra forma", () => {
    for (const numero of [
      "",
      "000001",
      "AQ-2026-1",
      "AQ-26-000001",
      "AQ-2026-0000011",
      "PQR-2026-000001",
      "AQ-2026-000001 OR 1=1",
      123,
      null,
    ]) {
      expect(validarConsulta({ ...valida, numero })).toEqual({ errores: { numero: true } });
    }
  });

  it("rechaza un correo inválido o demasiado largo", () => {
    for (const email of ["", "persona", "a@b", "a b@c.co", `${"a".repeat(250)}@c.co`, 5]) {
      expect(validarConsulta({ ...valida, email })).toEqual({ errores: { email: true } });
    }
  });

  it("exige el token de Turnstile", () => {
    for (const turnstileToken of ["", "   ", "a".repeat(2049), undefined]) {
      expect(validarConsulta({ ...valida, turnstileToken })).toEqual({
        errores: { turnstileToken: true },
      });
    }
  });

  it("con un cuerpo que no es un objeto marca todos los campos", () => {
    for (const cuerpo of [null, "texto", [valida], 1]) {
      expect(validarConsulta(cuerpo)).toEqual({
        errores: { numero: true, email: true, turnstileToken: true },
      });
    }
  });
});

const pedido: PedidoConsultado = {
  email: "persona@ejemplo.co",
  estado: "enviado",
  creado_en: "2026-12-01T15:00:00Z",
  vence_en: "2026-12-02T15:00:00Z",
  metodo_entrega: "envio_otra_ciudad",
  total_cop: 30000,
  pedido_items: [
    { nombre_producto: "Cloro", presentacion: "Galón", aroma: null, cantidad: 2 },
  ],
  pedido_eventos: [
    { estado_nuevo: "pagado", nota: "nota del pago" },
    { estado_nuevo: "enviado", nota: "Guía 123" },
  ],
};

const resumir = (cambios: Partial<PedidoConsultado> = {}, email = pedido.email) =>
  resumirPedido(
    "AQ-2026-000001",
    email,
    { ...pedido, ...cambios },
    new Date("2026-12-03T00:00:00Z"),
  );

describe("resumirPedido", () => {
  it("no distingue entre un pedido inexistente y un correo que no coincide", () => {
    expect(resumirPedido("AQ-2026-000001", pedido.email, null, new Date())).toBeNull();
    expect(resumir({}, "otra@ejemplo.co")).toBeNull();
  });

  it("devuelve solo los campos que se pueden mostrar", () => {
    // Aunque la fila trajera más datos, no pasan al resumen.
    const resumen = resumir({
      direccion: "Calle 1",
      numero_documento: "12345",
      telefono: "3000000000",
    } as Partial<PedidoConsultado>);
    expect(Object.keys(resumen!).sort()).toEqual(
      ["estado", "fecha", "flete", "metodo", "nota", "numero", "productos", "total"],
    );
    expect(JSON.stringify(resumen)).not.toMatch(/Calle 1|12345|3000000000|persona@/);
    expect(resumen).toMatchObject({
      estado: "Tu pedido fue enviado.",
      productos: [{ descripcion: "Cloro · Galón", cantidad: 2 }],
      metodo: "Envío a otra ciudad",
      nota: "Guía 123",
    });
  });

  it("avisa del flete solo en envíos a otra ciudad", () => {
    expect(resumir()?.flete).toBe("Flete por coordinar");
    expect(resumir({ metodo_entrega: "recoger_en_tienda" })?.flete).toBeNull();
    expect(resumir({ metodo_entrega: "domicilio" })?.flete).toBeNull();
  });

  it("solo muestra la nota mientras está enviado, y solo la de ese evento", () => {
    expect(resumir({ estado: "pagado" })?.nota).toBeNull();
    expect(resumir({ estado: "entregado" })?.nota).toBeNull();
    expect(resumir({ pedido_eventos: [] })?.nota).toBeNull();
  });

  it("un pendiente con el plazo cumplido se muestra como vencido", () => {
    expect(resumir({ estado: "pendiente_pago" })?.estado).toBe(
      "El plazo para pagar venció.",
    );
    expect(
      resumir({ estado: "pendiente_pago", vence_en: "2026-12-04T00:00:00Z" })?.estado,
    ).toBe("Pendiente de pago.");
  });
});

describe("pedidos con Mercado Pago", () => {
  const pendiente = { estado: "pendiente_pago" as const, mp_order_id: "ORD1" };

  it("nunca se ven vencidos, aunque haya pasado vence_en", () => {
    expect(resumir({ ...pendiente, mp_estado: "creada" })?.estado).toBe("Pendiente de pago.");
    expect(resumir({ ...pendiente, mp_estado: "en_proceso" })?.estado).toBe("Pago en verificación.");
  });

  it("no exponen los datos de Mercado Pago", () => {
    const resumen = resumir({
      ...pendiente,
      mp_estado: "en_proceso",
      cancelado_motivo: "pago_rechazado",
    });
    expect(Object.keys(resumen!).sort()).toEqual(
      ["estado", "fecha", "flete", "metodo", "nota", "numero", "productos", "total"],
    );
    expect(JSON.stringify(resumen)).not.toMatch(/ORD1|en_proceso|mp_|pago_rechazado/);
  });

  it("un cancelado por pago explica el motivo en lenguaje del cliente", () => {
    const motivo = (m: string | null) =>
      resumir({ estado: "cancelado", mp_order_id: "ORD1", cancelado_motivo: m })?.estado;
    expect(motivo("pago_no_completado")).toBe("El pedido fue cancelado. El pago no se completó.");
    expect(motivo("pago_sin_confirmar")).toBe("El pedido fue cancelado. El pago no se completó.");
    expect(motivo("pago_rechazado")).toBe("El pedido fue cancelado. El pago fue rechazado.");
    expect(motivo("pago_monto_invalido")).toBe("El pedido fue cancelado.");
    expect(motivo(null)).toBe("El pedido fue cancelado.");
  });

  it("sin Mercado Pago todo sigue igual", () => {
    expect(resumir({ estado: "pendiente_pago", mp_order_id: null })?.estado).toBe(
      "El plazo para pagar venció.",
    );
  });
});
