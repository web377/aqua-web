import { cacheLife } from "next/cache";
import Link from "next/link";
import { CalendarDays, MessageCircle, Store, Truck } from "lucide-react";
import { business, whatsappUrl, yearsInBusiness } from "@content/business";
import { formatCOP } from "@/lib/format";
import { contenedor, retraso } from "./estilos";

const enlace =
  "inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline";

// Cuatro datos cortos, sin tarjetas: se separan con líneas finas.
export async function BeneficiosFranja() {
  // Con Cache Components new Date() solo es válido dentro de un scope en
  // caché (yearsInBusiness() lo usa). Se renueva a diario.
  "use cache";
  cacheLife("days");
  const anios = yearsInBusiness();

  const items = [
    {
      Icono: Truck,
      titulo: `Domicilio gratis desde ${formatCOP(business.domicilioGratisDesde)}`,
      detalle: (
        <>
          En {business.address.city}.{" "}
          <Link href="/legal/terminos#domicilios-en-villavicencio" className={enlace}>
            Aplican términos y condiciones
          </Link>
          .
        </>
      ),
    },
    {
      Icono: Store,
      titulo: "Recoge en tienda",
      detalle: business.address.street,
    },
    {
      Icono: CalendarDays,
      titulo: `Desde el año ${business.foundedYear}`,
      detalle: `${anios} ${anios === 1 ? "año" : "años"} en ${business.address.city}`,
    },
    {
      Icono: MessageCircle,
      titulo: "Asesoría por WhatsApp",
      detalle: (
        <a
          href={whatsappUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className={enlace}
        >
          {business.salesWhatsapp.display}
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
      ),
    },
  ];

  return (
    <section aria-label="Beneficios" className="border-b border-t-2 border-b-gray-line border-t-brand-red bg-white">
      <ul
        className={`${contenedor} grid grid-cols-2 gap-x-6 gap-y-6 py-8 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-gray-line`}
      >
        {items.map(({ Icono, titulo, detalle }, i) => (
          <li
            key={titulo}
            data-revelar={i % 2 === 0 ? "izquierda" : "derecha"}
            className="flex items-start gap-3 lg:px-6 lg:first:pl-0 lg:last:pr-0"
            style={retraso(i)}
          >
            <Icono aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-brand-red" />
            <div>
              <p className="font-semibold text-ink">{titulo}</p>
              <p className="text-sm text-gray-text">{detalle}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
