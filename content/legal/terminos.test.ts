import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { terminos } from "./terminos";
import type { BloqueLegal } from "./types";

// Solo se quita el marcado de markdown; las palabras deben coincidir todas.
const plano = (texto: string) => texto.replace(/\s+/g, " ").trim();

const deBloque = (b: BloqueLegal) =>
  b.tipo === "lista" ? b.elementos.join(" ") : `${b.destacado ?? ""}${b.texto}`;

describe("términos", () => {
  it("tiene el texto exacto de la fuente", () => {
    const fuente = readFileSync(new URL("./fuentes/terminos.md", import.meta.url), "utf8")
      .replace(/^(#{1,3}|-) /gm, "")
      .replaceAll("**", "");
    const convertido = [
      terminos.title,
      ...terminos.intro.map(deBloque),
      ...terminos.sections.flatMap((s) => [s.titulo, ...s.bloques.map(deBloque)]),
    ].join(" ");
    expect(plano(convertido)).toBe(plano(fuente));
  });

  it("tiene las anclas que usan los enlaces, sin repetir", () => {
    const anclas = terminos.sections.map((s) => s.id);
    expect(anclas).toContain("domicilios-en-villavicencio");
    expect(anclas).toContain("cambios-voluntarios");
    expect(new Set(anclas).size).toBe(anclas.length);
  });
});
