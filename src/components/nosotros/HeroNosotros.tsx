import { cacheLife } from "next/cache";
import { business, yearsInBusiness } from "@content/business";
import { HeroNosotrosMovimiento } from "./HeroNosotrosMovimiento";

// Calcula los años en el servidor: con Cache Components new Date() solo es
// válido dentro de un scope en caché (yearsInBusiness() lo usa). Se renueva a
// diario, y el movimiento vive en el componente cliente.
export async function HeroNosotros() {
  "use cache";
  cacheLife("days");
  return (
    <HeroNosotrosMovimiento
      anio={business.foundedYear}
      anios={yearsInBusiness()}
      ciudad={business.address.city}
    />
  );
}
