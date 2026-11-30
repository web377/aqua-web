import type { LegalDoc } from "./types";

// La versión que acepta cada persona se guarda en la tabla consentimientos.
// Todo cambio de texto exige una versión nueva.
const legalDocs: Partial<Record<LegalDoc["slug"], LegalDoc>> = {};

export function getLegalDoc(slug: LegalDoc["slug"]): LegalDoc | undefined {
  return legalDocs[slug];
}
