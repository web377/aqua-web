import { cookies } from "./cookies";
import { datos } from "./datos";
import { terminos } from "./terminos";
import type { LegalDoc } from "./types";

// La versión que acepta cada persona se guarda en la tabla consentimientos.
// Todo cambio de texto exige una versión nueva.
const legalDocs: Partial<Record<LegalDoc["slug"], LegalDoc>> = { terminos, datos, cookies };

export function getLegalDoc(slug: LegalDoc["slug"]): LegalDoc | undefined {
  return legalDocs[slug];
}
