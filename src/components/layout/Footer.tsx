import { cacheLife } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { business, whatsappUrl } from "@content/business";
import { ConfigurarCookies } from "@/components/analitica/ConfigurarCookies";
import { productLines } from "@content/lines";
import { formatHorario } from "@/lib/format";

const helpLinks = [
  { label: "Consultar pedido", href: "/consultar-pedido" },
  { label: "Cambios y devoluciones", href: "/legal/terminos#cambios-voluntarios" },
  { label: "Peticiones, quejas y reclamos", href: "/pqr" },
  { label: "Términos y condiciones", href: "/legal/terminos" },
  { label: "Política de tratamiento de datos", href: "/legal/datos" },
  { label: "Política de cookies", href: "/legal/cookies" },
] as const;

const linkClass =
  "inline-flex min-h-11 items-center underline-offset-2 hover:underline focus-visible:outline-white";

export async function Footer() {
  // El año se calcula al renderizar; con Cache Components new Date() solo es
  // válido dentro de un scope en caché. Se renueva a diario.
  "use cache";
  cacheLife("days");
  const year = new Date().getFullYear();
  const { address } = business;

  return (
    <footer className="bg-primary text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <section aria-labelledby="pie-negocio">
          {/* Decorativo: el nombre está justo debajo. */}
          <Image
            src="/brand/logo-aqua-footer.png"
            alt=""
            width={218}
            height={100}
            // Placa blanca: el logo es transparente y de letras oscuras, como el fondo del pie.
            className="mb-4 h-24 w-auto rounded-xl bg-white p-2"
          />
          <h2 id="pie-negocio" className="mb-3 text-lg font-bold">
            {business.tradeName}
          </h2>
          <p>NIT {business.nit}</p>
          <p className="mb-2">
            {address.street}, {address.city}, {address.region}
          </p>
          <ul>
            <li>
              <a href={`mailto:${business.email}`} className={linkClass}>
                {business.email}
              </a>
            </li>
            <li>
              <a href={`tel:${business.phone.e164}`} className={linkClass}>
                Teléfono: {business.phone.display}
              </a>
            </li>
            <li>
              <a
                href={whatsappUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                WhatsApp de ventas: {business.salesWhatsapp.display}
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            </li>
            <li>
              <a
                href={business.instagram.url}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                Instagram: @{business.instagram.handle}
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            </li>
          </ul>
        </section>

        <section aria-labelledby="pie-horario">
          <h2 id="pie-horario" className="mb-3 text-lg font-bold">
            Horario
          </h2>
          <dl className="space-y-2">
            {business.openingHours.map((day) => (
              <div key={day.label}>
                <dt className="font-semibold">{day.label}</dt>
                <dd>
                  {formatHorario(day)}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <nav aria-labelledby="pie-productos">
          <h2 id="pie-productos" className="mb-3 text-lg font-bold">
            Productos
          </h2>
          <ul>
            {productLines.map((line) => (
              <li key={line.slug}>
                <Link
                  href={`/catalogo?linea=${line.slug}`}
                  className={linkClass}
                >
                  {line.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="pie-ayuda">
          <h2 id="pie-ayuda" className="mb-3 text-lg font-bold">
            Ayuda
          </h2>
          <ul>
            {helpLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
            <ConfigurarCookies className={linkClass} />
          </ul>
        </nav>
      </div>

      <div className="border-t border-white/20 px-4 py-4 text-center text-sm">
        © {year} {business.tradeName}
      </div>
    </footer>
  );
}
