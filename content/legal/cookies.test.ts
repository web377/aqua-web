import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cookies } from "./cookies";
import type { BloqueLegal } from "./types";

// Solo se quita el marcado de markdown; las palabras deben coincidir todas.
const plano = (texto: string) => texto.replace(/\s+/g, " ").trim();

const deBloque = (b: BloqueLegal) =>
  b.tipo === "lista" ? b.elementos.join(" ") : `${b.destacado ?? ""}${b.texto}`;

describe("política de cookies", () => {
  it("tiene el texto exacto de la fuente", () => {
    const fuente = readFileSync(new URL("./fuentes/cookies.md", import.meta.url), "utf8")
      .replace(/^(#{1,3}|-) /gm, "")
      .replaceAll("**", "");
    const convertido = [
      cookies.title,
      ...cookies.intro.map(deBloque),
      ...cookies.sections.flatMap((s) => [s.titulo, ...s.bloques.map(deBloque)]),
    ].join(" ");
    expect(plano(convertido)).toBe(plano(fuente));
  });

  it("no repite anclas", () => {
    const anclas = cookies.sections.map((s) => s.id);
    expect(anclas.length).toBeGreaterThan(0);
    expect(new Set(anclas).size).toBe(anclas.length);
  });
});
