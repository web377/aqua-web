import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { business, whatsappUrl } from "@content/business";
import { nombresDeLinea } from "@/lib/catalogo/inicio";
import type { Producto } from "@/lib/catalogo/tipos";
import { botonBlanco, contenedor, seccion } from "./estilos";

const SLUG_PISCINAS = "piscinas-y-accesorios";

export function ServicioDePiscinas({ productos }: { productos: Producto[] }) {
  // Los destacados de la línea van primero.
  const nombres = nombresDeLinea(productos, SLUG_PISCINAS, 4, true);

  return (
    <section aria-labelledby="piscinas" className={`${seccion} bg-white`}>
      <div className={contenedor}>
        <div
          data-revelar
          className="relative grid gap-8 overflow-hidden rounded-2xl bg-primary p-6 text-white shadow-suave md:p-10 lg:grid-cols-2 lg:items-center lg:p-12"
        >
          <div className="relative">
            <h2
              id="piscinas"
              className="text-2xl font-bold tracking-tight md:text-3xl"
            >
              Servicio de piscinas
            </h2>
            <p className="mt-3 max-w-xl text-lg">{business.servicioPiscinas}</p>
            <a
              href={whatsappUrl(
                "Hola, quiero información sobre el servicio de piscinas.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={`${botonBlanco} mt-6`}
            >
              Solicitar información por WhatsApp
              <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          </div>

          <div className="relative">
            {/* Círculo decorativo asomando por detrás de la tarjeta de vidrio:
                así el desenfoque tiene algo que difuminar. */}
            <svg
              aria-hidden="true"
              viewBox="0 0 400 400"
              className="pointer-events-none absolute -right-10 -top-10 size-48 text-secondary/30"
            >
              <circle cx="200" cy="200" r="200" fill="currentColor" />
            </svg>
            <Link
              href={`/catalogo?linea=${SLUG_PISCINAS}`}
              className="group relative block rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-md inset-shadow-[0_1px_0_rgb(255_255_255/0.15)] transition-[transform,background-color] duration-200 hover:bg-white/15 focus-visible:outline-white motion-safe:active:scale-[0.98] motion-safe:hover:-translate-y-0.5"
            >
              <span className="inline-flex items-center gap-2 text-lg font-semibold">
                Ver productos para piscinas
                <ArrowRight aria-hidden="true" className="size-5" />
              </span>
              {nombres.length > 0 && (
                <span className="mt-4 block space-y-2">
                  {nombres.map((nombre) => (
                    <span key={nombre} className="flex items-start gap-2 text-base">
                      <span
                        aria-hidden="true"
                        className="mt-2 size-1.5 shrink-0 rounded-full bg-white"
                      />
                      {nombre}
                    </span>
                  ))}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
