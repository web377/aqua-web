import { describe, expect, it } from "vitest";
import { formatCOP } from "../format";
import { mensajeWhatsappPedido } from "./mensaje-whatsapp";

describe("mensajeWhatsappPedido", () => {
  it("recoger en tienda", () => {
    expect(
      mensajeWhatsappPedido({
        numero: "AQ-2026-000010",
        totalCop: 135900,
        metodo: "recoger_en_tienda",
      }),
    ).toBe(
      `Hola, hice el pedido AQ-2026-000010 en la tienda en línea por ${formatCOP(135900)}. Lo recojo en la tienda. Quedo atento al link de pago.`,
    );
  });

  it("envío a otra ciudad", () => {
    expect(
      mensajeWhatsappPedido({
        numero: "AQ-2026-000011",
        totalCop: 15900,
        metodo: "envio_otra_ciudad",
        ciudad: "Bogotá",
        departamento: "Bogotá D.C",
      }),
    ).toBe(
      `Hola, hice el pedido AQ-2026-000011 en la tienda en línea por ${formatCOP(15900)} en productos, con envío a Bogotá, Bogotá D.C. Quedo atento para coordinar el flete y el link de pago.`,
    );
  });

  it("el monto sale con el formato de pesos colombianos", () => {
    const m = mensajeWhatsappPedido({
      numero: "AQ-2026-000012",
      totalCop: 1250000,
      metodo: "recoger_en_tienda",
    });
    expect(m).toContain(formatCOP(1250000));
    expect(m).toMatch(/\$\s?1\.250\.000/);
  });

  it("no filtra datos personales aunque lleguen en el objeto", () => {
    const conExtras = {
      numero: "AQ-2026-000013",
      totalCop: 1000,
      metodo: "envio_otra_ciudad" as const,
      ciudad: "Cali",
      departamento: "Valle del Cauca",
      nombre: "PRUEBA STHENA",
      numeroDocumento: "1018456789",
      telefono: "3001234567",
      email: "prueba-6a@example.com",
      direccion: "Calle 10 # 5-20",
      indicaciones: "Apto 301",
    };
    const m = mensajeWhatsappPedido(conExtras);
    for (const secreto of [
      "PRUEBA STHENA",
      "1018456789",
      "3001234567",
      "prueba-6a@example.com",
      "Calle 10",
      "Apto 301",
    ]) {
      expect(m).not.toContain(secreto);
    }
  });
});
