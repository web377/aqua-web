import { describe, expect, it } from "vitest";
import { medidasReducidas } from "./reduccion";

describe("medidasReducidas", () => {
  it("limita el lado mayor a 1600 px y conserva la proporción", () => {
    expect(medidasReducidas(4000, 3000)).toEqual({ ancho: 1600, alto: 1200 });
    expect(medidasReducidas(3000, 4000)).toEqual({ ancho: 1200, alto: 1600 });
  });

  it("no agranda una foto pequeña", () => {
    expect(medidasReducidas(800, 600)).toEqual({ ancho: 800, alto: 600 });
  });

  it("nunca deja un lado en cero", () => {
    expect(medidasReducidas(10000, 1)).toEqual({ ancho: 1600, alto: 1 });
  });
});
