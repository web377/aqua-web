import { describe, expect, it } from "vitest";
import {
  ciudadesDe,
  ciudadesDeEnvio,
  validarCamposPedido,
  validarEntradaPedido,
} from "./validar-entrada";

const UUID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";

const base = {
  tipoDocumento: "CC",
  numeroDocumento: "1018456789",
  nombre: "Ana María Pérez",
  email: "Ana@Correo.com",
  telefono: "300 123 4567",
  lineas: [{ codigo: "ac 003", cantidad: 2 }],
  autorizaDatos: true,
  turnstileToken: "token-de-prueba",
  claveIdempotencia: UUID,
};

const recoger = { ...base, metodoEntrega: "recoger_en_tienda" };

// Meta (50) es el departamento de Villavicencio; Bogotá D.C. (11) sirve de otra ciudad.
const envio = {
  ...base,
  metodoEntrega: "envio_otra_ciudad",
  departamentoId: "11",
  ciudadId: "001",
  direccion: "  Calle 10 # 5-20  ",
  indicaciones: "Apto 301",
};

function campoDeError(cuerpo: unknown) {
  const r = validarEntradaPedido(cuerpo);
  return r.ok ? null : r.campo;
}

describe("régimen tributario", () => {
  const nit = { ...recoger, tipoDocumento: "NIT", numeroDocumento: "900123456" };

  it("con NIT acepta los cinco códigos", () => {
    for (const regimen of ["RS", "RSTN", "RSTS", "RC", "GC"]) {
      const r = validarEntradaPedido({ ...nit, regimen });
      expect(r.ok && r.datos.regimen).toBe(regimen);
    }
  });

  it("con NIT es obligatorio y no acepta otros valores", () => {
    for (const regimen of [undefined, null, "", "rs", "XX", 1]) {
      expect(campoDeError({ ...nit, regimen })).toBe("regimen");
    }
  });

  it("con CC o CE se guarda RS e ignora lo que llegue", () => {
    for (const tipoDocumento of ["CC", "CE"]) {
      for (const regimen of [undefined, "GC", "XX"]) {
        const r = validarEntradaPedido({ ...recoger, tipoDocumento, regimen });
        expect(r.ok && r.datos.regimen).toBe("RS");
      }
    }
  });
});

describe("validarEntradaPedido: casos válidos", () => {
  it("recoger en tienda, normalizando y sin dirección", () => {
    const r = validarEntradaPedido({ ...recoger, direccion: "no se guarda" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.datos.email).toBe("ana@correo.com");
      expect(r.datos.telefono).toBe("3001234567");
      expect(r.datos.lineas).toEqual([{ codigo: "AC003", cantidad: 2 }]);
      expect(r.datos.entrega).toEqual({ metodo: "recoger_en_tienda" });
    }
  });

  it("envío a otra ciudad, con dirección recortada y nombres de Ribisoft", () => {
    const r = validarEntradaPedido(envio);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.datos.entrega).toMatchObject({
        metodo: "envio_otra_ciudad",
        departamentoId: "11",
        ciudadId: "001",
        direccion: "Calle 10 # 5-20",
        indicaciones: "Apto 301",
      });
    }
  });

  it("las indicaciones son opcionales", () => {
    const r = validarEntradaPedido({ ...envio, indicaciones: undefined });
    expect(r.ok).toBe(true);
    if (r.ok && r.datos.entrega.metodo === "envio_otra_ciudad") {
      expect(r.datos.entrega.indicaciones).toBeNull();
    }
  });

  it("acepta CE y NIT sin dígito de verificación", () => {
    expect(validarEntradaPedido({ ...recoger, tipoDocumento: "CE" }).ok).toBe(true);
    expect(
      validarEntradaPedido({
        ...recoger,
        tipoDocumento: "NIT",
        numeroDocumento: "900123456",
        regimen: "RC",
      }).ok,
    ).toBe(true);
  });
});

describe("validarEntradaPedido: rechazos", () => {
  it('rechaza "domicilio" sin un punto en el mapa', () => {
    expect(
      campoDeError({ ...base, metodoEntrega: "domicilio", direccion: "Calle 10 # 5-20" }),
    ).toBe("ubicacion");
  });

  it("rechaza Villavicencio como otra ciudad", () => {
    expect(campoDeError({ ...envio, departamentoId: "50", ciudadId: "001" })).toBe("ciudadId");
  });

  it("rechaza una ciudad que no existe", () => {
    expect(campoDeError({ ...envio, ciudadId: "999999" })).toBe("ciudadId");
    expect(campoDeError({ ...envio, departamentoId: "00" })).toBe("departamentoId");
  });

  it("rechaza un NIT con guion", () => {
    expect(
      campoDeError({ ...recoger, tipoDocumento: "NIT", numeroDocumento: "900123456-7" }),
    ).toBe("numeroDocumento");
  });

  it("rechaza un teléfono de 9 dígitos", () => {
    expect(campoDeError({ ...recoger, telefono: "300123456" })).toBe("telefono");
  });

  it('rechaza autorizaDatos en "true" (string)', () => {
    expect(campoDeError({ ...recoger, autorizaDatos: "true" })).toBe("autorizaDatos");
  });

  it("rechaza lineas vacías", () => {
    expect(campoDeError({ ...recoger, lineas: [] })).toBe("lineas");
  });

  it("rechaza un email inválido", () => {
    expect(campoDeError({ ...recoger, email: "ana@correo" })).toBe("email");
  });

  it("rechaza una claveIdempotencia que no es uuid v4", () => {
    expect(campoDeError({ ...recoger, claveIdempotencia: "123" })).toBe("claveIdempotencia");
    // uuid v1 (el dígito de versión no es 4)
    expect(
      campoDeError({ ...recoger, claveIdempotencia: "3f2b8c1e-5a4d-1e6f-9b7a-1c2d3e4f5a6b" }),
    ).toBe("claveIdempotencia");
  });

  it("rechaza turnstileToken vacío y dirección corta en envío", () => {
    expect(campoDeError({ ...recoger, turnstileToken: "  " })).toBe("turnstileToken");
    expect(campoDeError({ ...envio, direccion: "abc" })).toBe("direccion");
  });

  it("rechaza lo que no es un objeto", () => {
    expect(campoDeError(null)).toBe("cuerpo");
    expect(campoDeError([])).toBe("cuerpo");
  });
});

describe("ciudades", () => {
  const ids = (lista: { id: string }[]) => lista.map((c) => c.id);

  it("el envío ofrece las del departamento menos Villavicencio", () => {
    expect(ids(ciudadesDe("50"))).toContain("001");
    expect(ids(ciudadesDeEnvio("50"))).toEqual(ids(ciudadesDe("50")).filter((id) => id !== "001"));
    // El mismo código de ciudad en otro departamento no es Villavicencio.
    expect(ids(ciudadesDeEnvio("11"))).toContain("001");
  });
});

describe("validarCamposPedido", () => {
  it("un cuerpo con 3 campos inválidos devuelve los 3", () => {
    const r = validarCamposPedido({
      ...envio,
      nombre: "A",
      telefono: "123",
      autorizaDatos: false,
    });
    expect(r).toEqual({
      errores: { nombre: true, telefono: true, autorizaDatos: true },
    });
  });

  it("un cuerpo válido devuelve los datos", () => {
    expect("datos" in validarCamposPedido(recoger)).toBe(true);
  });

  it("sin departamento válido solo marca el departamento, no la ciudad", () => {
    expect(
      validarCamposPedido({ ...envio, departamentoId: "", ciudadId: "" }),
    ).toEqual({ errores: { departamentoId: true } });
  });

  it("validarEntradaPedido informa el primer error en el orden de siempre", () => {
    expect(
      campoDeError({ ...recoger, autorizaDatos: false, telefono: "1", nombre: "A" }),
    ).toBe("nombre");
    expect(
      campoDeError({ ...recoger, autorizaDatos: false, turnstileToken: "" }),
    ).toBe("autorizaDatos");
  });
});
