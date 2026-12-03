import { describe, expect, it } from "vitest";
import { parametrosCrearPedido } from "./parametros";
import { validarEntradaPedido } from "./validar-entrada";

// Lo que enviaría un navegador intentando atribuir el pedido a otra cuenta.
const cuerpo = {
  tipoDocumento: "CC",
  numeroDocumento: "123456",
  nombre: "Ana Pérez",
  email: "ana@ejemplo.co",
  telefono: "3001234567",
  metodoEntrega: "recoger_en_tienda",
  lineas: [{ codigo: "PSC001", cantidad: 1 }],
  autorizaDatos: true,
  turnstileToken: "token",
  claveIdempotencia: "3f2b8c1a-9d4e-4a7b-8c2d-1e5f6a7b8c9d",
  user_id: "00000000-0000-4000-8000-000000000bad",
  userId: "00000000-0000-4000-8000-000000000bad",
};

function parametros(userId: string | null) {
  const r = validarEntradaPedido(cuerpo);
  if (!r.ok) throw new Error(r.campo);
  return parametrosCrearPedido(r.datos, userId, 150000);
}

describe("user_id enviado desde el navegador", () => {
  it("la validación no lo conserva", () => {
    const r = validarEntradaPedido(cuerpo);
    expect(JSON.stringify(r)).not.toContain("000000000bad");
  });

  it("un invitado queda con user_id null", () => {
    expect(parametros(null).user_id).toBeNull();
    expect(JSON.stringify(parametros(null))).not.toContain("000000000bad");
  });

  it("con sesión se usa el usuario de la sesión", () => {
    const sesion = "11111111-1111-4111-8111-111111111111";
    expect(parametros(sesion).user_id).toBe(sesion);
    expect(JSON.stringify(parametros(sesion))).not.toContain("000000000bad");
  });
});
