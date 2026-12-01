import { cacheLife } from "next/cache";
import { business, whatsappUrl, yearsInBusiness } from "@content/business";
import { formatHora } from "@/lib/format";
import { botonSecundario, contenedor, seccion } from "./estilos";

const enlace =
  "inline-flex min-h-11 items-center text-primary underline underline-offset-2 hover:no-underline";

export async function TrayectoriaYVisitanos() {
  // Con Cache Components new Date() solo es válido dentro de un scope en
  // caché (yearsInBusiness() lo usa). Se renueva a diario.
  "use cache";
  cacheLife("days");
  const anios = yearsInBusiness();
  const { address } = business;

  return (
    <section aria-label="Trayectoria y ubicación" className={`${seccion} bg-neutral`}>
      <div className={`${contenedor} grid gap-10 lg:grid-cols-2 lg:items-center`}>
        <div data-revelar>
          <p className="text-5xl font-bold tracking-tight text-primary">
            Desde {business.foundedYear}
          </p>
          <p className="mt-3 max-w-md text-xl text-gray-text">
            {anios} {anios === 1 ? "año" : "años"} atendiendo a hogares y
            negocios en {address.city}.
          </p>
        </div>

        <div
          data-revelar
          className="rounded-2xl border border-gray-line bg-white p-6 shadow-suave md:p-8"
          style={{ "--retraso": "120ms" } as React.CSSProperties}
        >
          <h2 className="mb-4 text-2xl font-bold tracking-tight text-primary">
            Visítanos
          </h2>
          <p className="font-semibold">{business.tradeName}</p>
          <p className="mb-4">
            {address.street}, {address.city}, {address.region}
          </p>
          <dl className="mb-4 space-y-2">
            {business.openingHours.map((dia) => (
              <div key={dia.label} className="flex flex-wrap justify-between gap-x-4">
                <dt className="text-gray-text">{dia.label}</dt>
                <dd className="font-semibold">
                  {dia.abre && dia.cierra
                    ? `${formatHora(dia.abre)} – ${formatHora(dia.cierra)}`
                    : "Cerrado"}
                </dd>
              </div>
            ))}
          </dl>
          <ul className="mb-4">
            <li>
              <a href={`tel:${business.phone.e164}`} className={enlace}>
                Teléfono: {business.phone.display}
              </a>
            </li>
            <li>
              <a
                href={whatsappUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className={enlace}
              >
                WhatsApp de ventas: {business.salesWhatsapp.display}
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            </li>
          </ul>
          <a
            href={business.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={botonSecundario}
          >
            Ver en Google Maps
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        </div>
      </div>
    </section>
  );
}
