import { describe, expect, it, vi } from "vitest";
import { armarCliente, armarPedido, type PedidoParaRibi } from "./armar.ts";
import type { ClienteRibi } from "./cliente.ts";
import { leerParametros } from "./config.ts";
import { enviarPedidoARibi } from "./envio.ts";
import { ErrorRibi } from "./envoltura.ts";

const parametros = { ...leerParametros({}), valorIncluyeIva: true, centroCosto: "CC1" };
const pedido: PedidoParaRibi = {
  numero: "AQ-2026-000001",
  tipo_documento: "CC",
  numero_documento: "1000",
  nombre: "Cliente de Prueba",
  email: "cliente@example.com",
  telefono: "3000000000",
  metodo_entrega: "domicilio",
  id_departamento_ribi: "05",
  id_ciudad_ribi: "999",
  direccion: "Calle de prueba",
  domicilio_cop: 8000,
  items: [{ codigo_ribi: "AUT035", cantidad: 2, precio_unitario_cop: 11900, iva_porcentaje: 19 }],
};

describe("armarCliente", () => {
  it("CC y CE van como RS, con su tipo de tercero", () => {
    expect(armarCliente(pedido, parametros)).toMatchObject({
      idCliente: "1000",
      idTipoTercero: "13",
      tipo: "RS",
      idPais: "169",
      listaPrecio: 1,
    });
    expect(armarCliente({ ...pedido, tipo_documento: "CE" }, parametros).idTipoTercero).toBe("22");
  });

  it("domicilio y recoger usan Villavicencio; otra ciudad, la del pedido", () => {
    for (const metodo_entrega of ["domicilio", "recoger_en_tienda"] as const) {
      expect(armarCliente({ ...pedido, metodo_entrega }, parametros)).toMatchObject({
        idCiudad: "001",
        idDepartamento: "50",
      });
    }
    expect(
      armarCliente({ ...pedido, metodo_entrega: "envio_otra_ciudad" }, parametros),
    ).toMatchObject({ idCiudad: "999", idDepartamento: "05" });
  });

  it("no inventa el régimen de un NIT ni la dirección", () => {
    expect(() => armarCliente({ ...pedido, tipo_documento: "NIT" }, parametros)).toThrow(
      "REGIMEN_NIT_PENDIENTE",
    );
    expect(() => armarCliente({ ...pedido, direccion: null }, parametros)).toThrow(
      "DIRECCION_PENDIENTE",
    );
  });
});

describe("armarPedido", () => {
  it("arma encabezado, líneas y el domicilio", () => {
    expect(armarPedido(pedido, parametros, "WEB1")).toEqual({
      nit: "1000",
      idUsuario: "WEB1",
      idBodega: "2",
      vendedor: "7",
      idCentroCosto: "CC1",
      observaciones: "WEB AQ-2026-000001",
      detalle: [
        { idReferencia: "AUT035", cantidad: 2, valor: 11900, iva: 19 },
        { idReferencia: "VR018", cantidad: 1, valor: 8000, iva: 0 },
      ],
    });
  });

  it("sin IVA descuenta el porcentaje; sin domicilio no agrega línea", () => {
    const armado = armarPedido(
      { ...pedido, domicilio_cop: 0 },
      { ...parametros, valorIncluyeIva: false, centroCosto: null },
      "WEB1",
    );
    expect(armado.detalle).toEqual([
      { idReferencia: "AUT035", cantidad: 2, valor: 10000, iva: 19 },
    ]);
    expect(armado).not.toHaveProperty("idCentroCosto");
  });

  it("falla si falta definir el IVA", () => {
    expect(() => armarPedido(pedido, { ...parametros, valorIncluyeIva: null }, "u")).toThrow(
      "VALOR_IVA_PENDIENTE",
    );
    const sinIva = { ...pedido, items: [{ ...pedido.items[0], iva_porcentaje: null }] };
    expect(() => armarPedido(sinIva, parametros, "u")).toThrow("IVA_PENDIENTE");
  });
});

describe("enviarPedidoARibi", () => {
  const error = (status: number) => new ErrorRibi("X", "x", [], "no_reintentable", status);

  function api(get: ClienteRibi["get"], post: ClienteRibi["post"]) {
    return { get, post, idUsuario: async () => "WEB1" };
  }
  const enviar = (cliente: ClienteRibi) =>
    enviarPedidoARibi({ activo: true, api: () => cliente, pedido, parametros });

  it("apagado no llama a Ribi", async () => {
    const crear = vi.fn();
    await expect(
      enviarPedidoARibi({ activo: false, api: crear, pedido, parametros }),
    ).rejects.toThrow("ENVIO_INACTIVO");
    expect(crear).not.toHaveBeenCalled();
  });

  it("con el cliente creado solo envía el pedido", async () => {
    const post = vi.fn().mockResolvedValue({ numero: "PD-1" });
    expect(await enviar(api(vi.fn().mockResolvedValue({}), post))).toEqual({ numero: "PD-1" });
    expect(post.mock.calls.map(([ruta]) => ruta)).toEqual(["/api/Pedidos"]);
  });

  it("si no existe lo crea, y si responde que ya existe lo consulta de nuevo", async () => {
    const get = vi.fn().mockRejectedValueOnce(error(404)).mockResolvedValueOnce({});
    const post = vi
      .fn()
      .mockRejectedValueOnce(error(409))
      .mockResolvedValueOnce({ numero: "PD-2" });
    expect(await enviar(api(get, post))).toEqual({ numero: "PD-2" });
    expect(post.mock.calls.map(([ruta]) => ruta)).toEqual(["/api/Clientes", "/api/Pedidos"]);
  });

  it("si no se puede crear el cliente no envía el pedido ni reintenta", async () => {
    const post = vi.fn().mockRejectedValue(error(400));
    await expect(enviar(api(vi.fn().mockRejectedValue(error(404)), post))).rejects.toMatchObject({
      status: 400,
    });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("una respuesta sin número queda como ambigua", async () => {
    await expect(
      enviar(api(vi.fn().mockResolvedValue({}), vi.fn().mockResolvedValue({}))),
    ).rejects.toMatchObject({ clasificacion: "ambiguo" });
  });
});
