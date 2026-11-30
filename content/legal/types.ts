export type LegalDoc = {
  slug: "terminos" | "datos" | "cookies" | "devoluciones";
  title: string;
  /** Versión semántica, por ejemplo "1.0.0". */
  version: string;
  /** Fecha de entrada en vigor, ISO YYYY-MM-DD. */
  effectiveDate: string;
  /** Texto del documento en markdown. */
  body: string;
};
