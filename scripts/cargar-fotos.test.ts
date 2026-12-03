import { describe, expect, it } from "vitest";
import { emparejar } from "./cargar-fotos.ts";
import type { VarianteFoto } from "./cargar-fotos.ts";

function variante(
  codigo: string,
  productoId: string,
  extra: Partial<VarianteFoto> = {},
): VarianteFoto {
  return {
    codigo,
    orden: 0,
    productoId,
    producto: productoId,
    imagenPath: null,
    ...extra,
  };
}

const variantes = [
  variante("PSC001", "cloro"),
  variante("PSC002", "cloro", { orden: 1 }),
  variante("AC003", "acido", { imagenPath: "acido/vieja.webp" }),
];

const archivos = (lista: { archivo: string }[]) => lista.map((p) => p.archivo);

describe("emparejar", () => {
  it("empareja por código sin importar mayúsculas, espacios ni la extensión", () => {
    const r = emparejar(["psc 001.JPG"], variantes, false);
    expect(r.subir).toEqual([
      {
        archivo: "psc 001.JPG",
        codigo: "PSC001",
        productoId: "cloro",
        producto: "cloro",
        anterior: null,
      },
    ]);
  });

  it("reporta los archivos sin pareja", () => {
    const r = emparejar(
      ["ZZZ999.png", "PSC001.gif", "PSC001", "PSC001-2.jpg", "notas.txt"],
      variantes,
      false,
    );
    expect(r.subir).toEqual([]);
    expect(r.sinPareja).toEqual([
      "PSC001",
      "PSC001-2.jpg",
      "PSC001.gif",
      "ZZZ999.png",
      "notas.txt",
    ]);
  });

  it("de un mismo producto toma el archivo del primer código", () => {
    const r = emparejar(["PSC002.jpg", "PSC001.webp"], variantes, false);
    expect(archivos(r.subir)).toEqual(["PSC001.webp"]);
    expect(archivos(r.sobrantes)).toEqual(["PSC002.jpg"]);
  });

  it("si solo está el segundo código, sirve para el producto", () => {
    const r = emparejar(["PSC002.jpg"], variantes, false);
    expect(archivos(r.subir)).toEqual(["PSC002.jpg"]);
  });

  it("salta los productos con foto salvo con reemplazar", () => {
    const sin = emparejar(["AC003.png"], variantes, false);
    expect(sin.subir).toEqual([]);
    expect(archivos(sin.conFoto)).toEqual(["AC003.png"]);

    const con = emparejar(["AC003.png"], variantes, true);
    expect(con.conFoto).toEqual([]);
    expect(con.subir[0].anterior).toBe("acido/vieja.webp");
  });
});
