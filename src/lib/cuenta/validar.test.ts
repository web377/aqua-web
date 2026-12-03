import { describe, expect, it } from "vitest";
import {
  MAXIMO_DIRECCIONES,
  puedeAgregarDireccion,
  validarDatosCliente,
  validarDireccion,
} from "./validar";

const direccion = {
  departamentoId: "05",
  ciudadId: "001",
  direccion: "Calle 10 # 20-30",
  indicaciones: "",
};

describe("validarDireccion", () => {
  it("recorta, completa los nombres y deja null las indicaciones vacías", () => {
    expect(validarDireccion({ ...direccion, direccion: "  Calle 10 # 20-30  " })).toEqual({
      datos: {
        departamentoId: "05",
        departamento: "Antioquia",
        ciudadId: "001",
        ciudad: "Medellín",
        direccion: "Calle 10 # 20-30",
        indicaciones: null,
      },
    });
  });

  it("ignora nombres de ciudad o departamento enviados por el navegador", () => {
    const r = validarDireccion({ ...direccion, ciudad: "Otra", departamento: "Otro" });
    expect("datos" in r && [r.datos.departamento, r.datos.ciudad]).toEqual([
      "Antioquia",
      "Medellín",
    ]);
  });

  it("rechaza un departamento o una ciudad que no existen", () => {
    expect(validarDireccion({ ...direccion, departamentoId: "00" })).toEqual({
      errores: { departamentoId: true },
    });
    expect(validarDireccion({ ...direccion, ciudadId: "999" })).toEqual({
      errores: { ciudadId: true },
    });
  });

  it("no acepta Villavicencio, igual que el envío del checkout", () => {
    expect(validarDireccion({ ...direccion, departamentoId: "50", ciudadId: "001" })).toEqual({
      errores: { ciudadId: true },
    });
  });

  it("revisa la longitud de la dirección y de las indicaciones", () => {
    for (const texto of ["", "abc", "a".repeat(201), 5]) {
      expect(validarDireccion({ ...direccion, direccion: texto })).toEqual({
        errores: { direccion: true },
      });
    }
    expect(validarDireccion({ ...direccion, indicaciones: "a".repeat(301) })).toEqual({
      errores: { indicaciones: true },
    });
  });

  it("permite hasta el máximo de direcciones", () => {
    expect(puedeAgregarDireccion(MAXIMO_DIRECCIONES - 1)).toBe(true);
    expect(puedeAgregarDireccion(MAXIMO_DIRECCIONES)).toBe(false);
    expect(MAXIMO_DIRECCIONES).toBe(5);
  });
});

describe("validarDatosCliente", () => {
  const datos = {
    nombre: " Ana Pérez ",
    tipoDocumento: "CC",
    numeroDocumento: "123456",
    telefono: "300 123 4567",
  };

  it("recorta y quita espacios del celular, sin campos de más", () => {
    expect(validarDatosCliente({ ...datos, user_id: "otro" })).toEqual({
      datos: {
        nombre: "Ana Pérez",
        tipoDocumento: "CC",
        numeroDocumento: "123456",
        telefono: "3001234567",
      },
    });
  });

  it("marca todos los campos inválidos", () => {
    expect(validarDatosCliente({})).toEqual({
      errores: { nombre: true, tipoDocumento: true, numeroDocumento: true, telefono: true },
    });
  });
});
