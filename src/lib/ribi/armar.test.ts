import { describe, expect, it, vi } from "vitest";

// "server-only" lanza un error fuera de un componente de servidor.
vi.mock("server-only", () => ({}));
import { business } from "../../../content/business.ts";
import { armarCliente, armarPedido, digitoVerificacion, type PedidoParaRibi } from "./armar.ts";
import type { ClienteRibi } from "./cliente.ts";
import { leerParametros } from "./config.ts";
import { enviarPedidoARibi } from "./envio.ts";
import { ErrorRibi } from "./envoltura.ts";

const parametros = leerParametros({
  RIBI_BODEGA: "002",
  RIBI_VENDEDOR: "07",
  RIBI_CENTRO_COSTO: "01",
  RIBI_VALOR_INCLUYE_IVA: "true",
});
const pedido: PedidoParaRibi = {
  numero: "AQ-2026-000001",
  tipo_documento: "CC",
  numero_documento: "1000",
  regimen: "RS",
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

describe("digitoVerificacion", () => {
  it("calcula el dígito de NIT reales", () => {
    expect(digitoVerificacion("800197268")).toBe("4"); // DIAN
    expect(digitoVerificacion("899999068")).toBe("1"); // Ecopetrol
    expect(digitoVerificacion("860001942")).toBe("8");
  });

  it("rechaza lo que no son solo dígitos", () => {
    expect(() => digitoVerificacion("860001942-8")).toThrow();
    expect(() => digitoVerificacion("")).toThrow();
  });
});

describe("armarCliente", () => {
  it("con NIT envía dv; con CC o CE no", () => {
    const nit = armarCliente(
      { ...pedido, tipo_documento: "NIT", numero_documento: "860001942", regimen: "RC" },
      parametros,
    );
    expect(nit.dv).toBe("8");
    expect(armarCliente(pedido, parametros)).not.toHaveProperty("dv");
    expect(armarCliente({ ...pedido, tipo_documento: "CE" }, parametros)).not.toHaveProperty("dv");
  });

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

  it("un NIT va con el régimen del pedido", () => {
    for (const regimen of ["RS", "RSTN", "RSTS", "RC", "GC"] as const) {
      expect(
        armarCliente({ ...pedido, tipo_documento: "NIT", regimen }, parametros),
      ).toMatchObject({ idTipoTercero: "31", tipo: regimen });
    }
  });

  it("un pedido anterior sin régimen: RS con CC, error con NIT", () => {
    expect(armarCliente({ ...pedido, regimen: null }, parametros).tipo).toBe("RS");
    expect(() =>
      armarCliente({ ...pedido, tipo_documento: "NIT", regimen: null }, parametros),
    ).toThrow("REGIMEN_NIT_PENDIENTE");
  });

  it("para recoger va la dirección de la tienda, en Villavicencio", () => {
    expect(
      armarCliente(
        { ...pedido, metodo_entrega: "recoger_en_tienda", direccion: null },
        parametros,
      ),
    ).toMatchObject({
      direccion: business.address.street,
      idCiudad: "001",
      idDepartamento: "50",
    });
  });

  it("no inventa la dirección de un domicilio o un envío", () => {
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
      idBodega: "002",
      vendedor: "07",
      idCentroCosto: "01",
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
      { ...parametros, valorIncluyeIva: false },
      "WEB1",
    );
    expect(armado.detalle).toEqual([
      { idReferencia: "AUT035", cantidad: 2, valor: 10000, iva: 19 },
    ]);
  });

  it("falla con un código propio si falta bodega, vendedor o centro de costo", () => {
    for (const [campo, codigo] of [
      ["bodega", "BODEGA_PENDIENTE"],
      ["vendedor", "VENDEDOR_PENDIENTE"],
      ["centroCosto", "CENTRO_COSTO_PENDIENTE"],
    ] as const) {
      expect(() => armarPedido(pedido, { ...parametros, [campo]: null }, "u")).toThrow(codigo);
    }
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

  it("sin un parámetro obligatorio no llama a Ribi", async () => {
    const cliente = { get: vi.fn(), post: vi.fn(), idUsuario: vi.fn() };
    await expect(
      enviarPedidoARibi({
        activo: true,
        api: () => cliente,
        pedido,
        parametros: { ...parametros, bodega: null },
      }),
    ).rejects.toThrow("BODEGA_PENDIENTE");
    expect(cliente.idUsuario).not.toHaveBeenCalled();
    expect(cliente.get).not.toHaveBeenCalled();
    expect(cliente.post).not.toHaveBeenCalled();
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
