import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  ImagenInvalida,
  LADO_MAXIMO,
  procesarImagen,
  rutaDeFoto,
} from "./procesar";

function lienzo(ancho: number, alto: number) {
  return sharp({
    create: {
      width: ancho,
      height: alto,
      channels: 3,
      background: { r: 10, g: 56, b: 113 },
    },
  });
}

describe("procesarImagen", () => {
  it("convierte jpeg, png y webp a webp", async () => {
    for (const entrada of [
      await lienzo(40, 30).jpeg().toBuffer(),
      await lienzo(40, 30).png().toBuffer(),
      await lienzo(40, 30).webp().toBuffer(),
    ]) {
      const salida = await sharp(await procesarImagen(entrada)).metadata();
      expect(salida.format).toBe("webp");
      expect([salida.width, salida.height]).toEqual([40, 30]);
    }
  });

  it("reduce a 1600 px el lado mayor sin deformar", async () => {
    const entrada = await lienzo(3200, 1000).jpeg().toBuffer();
    const salida = await sharp(await procesarImagen(entrada)).metadata();
    expect([salida.width, salida.height]).toEqual([LADO_MAXIMO, 500]);
  });

  it("aplica la orientación y quita los metadatos", async () => {
    const entrada = await lienzo(40, 20)
      .jpeg()
      .withExif({ IFD0: { Copyright: "dato privado" } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect((await sharp(entrada).metadata()).exif).toBeDefined();

    const salida = await sharp(await procesarImagen(entrada)).metadata();
    expect(salida.exif).toBeUndefined();
    expect(salida.orientation).toBeUndefined();
    expect([salida.width, salida.height]).toEqual([20, 40]);
  });

  it("rechaza lo que no sea jpeg, png o webp según su contenido", async () => {
    const gif = await lienzo(10, 10).gif().toBuffer();
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
    );
    const texto = Buffer.from("esto no es una foto.jpg");
    for (const entrada of [gif, svg, texto, Buffer.alloc(0)]) {
      await expect(procesarImagen(entrada)).rejects.toThrow(ImagenInvalida);
    }
  });

  it("rechaza una imagen cortada", async () => {
    const completa = await lienzo(400, 400).png().toBuffer();
    await expect(procesarImagen(completa.subarray(0, 60))).rejects.toThrow(
      ImagenInvalida,
    );
  });
});

describe("rutaDeFoto", () => {
  it("es producto/uuid.webp y no se repite", () => {
    const ruta = rutaDeFoto("abc");
    expect(ruta).toMatch(/^abc\/[0-9a-f-]{36}\.webp$/);
    expect(rutaDeFoto("abc")).not.toBe(ruta);
  });
});
