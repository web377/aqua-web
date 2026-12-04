export type BloqueLegal =
  /** `destacado` es el comienzo en negrita; `texto` puede traer saltos de línea. */
  | { tipo: "parrafo"; destacado?: string; texto: string }
  | { tipo: "lista"; elementos: string[] };

export type SeccionLegal = {
  /** Ancla de la sección. */
  id: string;
  /** 2 = sección, 3 = subsección. */
  nivel: 2 | 3;
  titulo: string;
  bloques: BloqueLegal[];
};

export type LegalDoc = {
  slug: "terminos" | "datos" | "cookies" | "devoluciones";
  title: string;
  /** Versión semántica, por ejemplo "1.0.0". */
  version: string;
  /** Fecha de entrada en vigor, ISO YYYY-MM-DD. */
  effectiveDate: string;
  intro: BloqueLegal[];
  sections: SeccionLegal[];
};
