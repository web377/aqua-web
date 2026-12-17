import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CLAVE_CONSENTIMIENTO,
  guardarDecision,
  idDeAnalitica,
  leerDecision,
  rutaSinAnalitica,
} from "./consentimiento";
import { parametrosEvento, registrarEvento, type ProductoDeEvento } from "./eventos";

const PERSONALES = {
  nombreComprador: "Persona De Prueba",
  email: "persona@example.com",
  numeroDocumento: "900000001",
  telefono: "3000000000",
  direccion: "Calle de prueba 1",
  numero: "AQ-2026-000001",
};

// Como si alguien pasara una fila con datos de más.
const producto = {
  codigo: "ABC1",
  nombre: "Cloro",
  cantidad: 2,
  precioCop: 5000,
  ...PERSONALES,
} as ProductoDeEvento;

function navegador(decision: "aceptado" | "rechazado" | null, ruta = "/checkout") {
  const gtag = vi.fn();
  const guardado = decision ? guardarDecision(decision, Date.now()) : null;
  vi.stubGlobal("window", {
    gtag,
    location: { pathname: ruta },
    localStorage: {
      getItem: (clave: string) => (clave === CLAVE_CONSENTIMIENTO ? guardado : null),
    },
    setTimeout,
  });
  vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-PRUEBA1");
  return gtag;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("eventos sin datos personales", () => {
  it("solo lleva código, nombre, cantidad, precio, valor y moneda", () => {
    expect(parametrosEvento([producto])).toEqual({
      currency: "COP",
      value: 10000,
      items: [{ item_id: "ABC1", item_name: "Cloro", quantity: 2, price: 5000 }],
    });
  });

  it("ningún evento envía los datos del comprador ni el número de pedido", () => {
    const gtag = navegador("aceptado");
    for (const nombre of ["view_item", "add_to_cart", "begin_checkout", "pedido_creado"] as const) {
      registrarEvento(nombre, [producto], 12000);
    }
    expect(gtag).toHaveBeenCalledTimes(4);
    const enviado = JSON.stringify(gtag.mock.calls);
    for (const valor of Object.values(PERSONALES)) expect(enviado).not.toContain(valor);
    for (const llave of Object.keys(PERSONALES)) expect(enviado).not.toContain(`"${llave}"`);
  });

  it("pago_aprobado sale sin productos y sin ningún dato del pedido", () => {
    const gtag = navegador("aceptado", "/pago/resultado");
    registrarEvento("pago_aprobado", []);
    expect(gtag).toHaveBeenCalledWith("event", "pago_aprobado", {});
    // Los demás eventos siguen exigiendo productos.
    registrarEvento("pedido_creado", []);
    expect(gtag).toHaveBeenCalledTimes(1);
  });

  it("pago_aprobado respeta el consentimiento", () => {
    for (const decision of [null, "rechazado"] as const) {
      const gtag = navegador(decision, "/pago/resultado");
      registrarEvento("pago_aprobado", []);
      expect(gtag).not.toHaveBeenCalled();
    }
  });

  it("no envía sin aceptación ni en zonas privadas", () => {
    for (const decision of [null, "rechazado"] as const) {
      const gtag = navegador(decision);
      registrarEvento("view_item", [producto]);
      expect(gtag).not.toHaveBeenCalled();
    }
    for (const ruta of ["/admin", "/cuenta/datos", "/ingresar"]) {
      const gtag = navegador("aceptado", ruta);
      registrarEvento("view_item", [producto]);
      expect(gtag).not.toHaveBeenCalled();
    }
  });

  it("no envía sin identificador de medición", () => {
    const gtag = navegador("aceptado");
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "");
    registrarEvento("view_item", [producto]);
    expect(gtag).not.toHaveBeenCalled();
  });
});

describe("consentimiento", () => {
  const ahora = Date.UTC(2026, 11, 4);
  const dias = (n: number) => n * 24 * 60 * 60 * 1000;

  it("dura 6 meses", () => {
    const texto = guardarDecision("aceptado", ahora);
    expect(leerDecision(texto, ahora + dias(182))).toBe("aceptado");
    expect(leerDecision(texto, ahora + dias(184))).toBeNull();
  });

  it("vuelve a preguntar si lo guardado no sirve", () => {
    for (const texto of [null, "x", "{}", '{"decision":"si","fecha":1}']) {
      expect(leerDecision(texto, ahora)).toBeNull();
    }
  });

  it("excluye las zonas privadas sin tocar rutas parecidas", () => {
    expect(rutaSinAnalitica("/cuenta")).toBe(true);
    expect(rutaSinAnalitica("/admin/pedidos")).toBe(true);
    expect(rutaSinAnalitica("/cuentas-claras")).toBe(false);
    expect(rutaSinAnalitica("/producto/cuenta")).toBe(false);
  });

  it("solo acepta identificadores G-", () => {
    expect(idDeAnalitica("G-AB12CD")).toBe("G-AB12CD");
    expect(idDeAnalitica("');alert(1)//")).toBeNull();
    expect(idDeAnalitica(undefined)).toBeNull();
  });
});
