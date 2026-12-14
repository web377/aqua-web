// Cálculo puro del domicilio a partir del subtotal y de la zona encontrada.
// Import relativo (no el alias @content) para poder probarlo con vitest.

import { business } from "../../../content/business";
import type { ResultadoZona } from "./buscar-zona";

export type Domicilio =
  | { modalidad: "domicilio"; valor: number; gratis: boolean }
  | { modalidad: "solo_recoger" };

export function calcularDomicilio(
  subtotal: number,
  resultado: ResultadoZona,
): Domicilio {
  switch (resultado.estado) {
    case "con_tarifa": {
      // Gratis desde el umbral, en cualquier zona con tarifa.
      const gratis = subtotal >= business.domicilioGratisDesde;
      return {
        modalidad: "domicilio",
        valor: gratis ? 0 : resultado.tarifa,
        gratis,
      };
    }
    // Solo las zonas dibujadas son domicilio: sin cobertura o fuera de todas,
    // no lo hay.
    case "sin_cobertura":
    case "fuera_de_zonas":
      return { modalidad: "solo_recoger" };
  }
}
