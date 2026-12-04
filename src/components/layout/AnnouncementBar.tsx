import Link from "next/link";
import { business } from "@content/business";
import { formatCOP } from "@/lib/format";

export function AnnouncementBar() {
  return (
    <div className="bg-brand-red px-2 text-white md:px-4">
      {/* En celular va un texto corto para que quepa en una línea con letra de
          12 px como mínimo. */}
      <p className="mx-auto flex max-w-7xl items-center justify-center gap-x-1.5 whitespace-nowrap py-1 text-center text-xs md:flex-wrap md:whitespace-normal md:text-sm">
        <span className="md:hidden">
          Domicilio gratis desde {formatCOP(business.domicilioGratisDesde)}
        </span>
        <span className="hidden md:inline">
          Domicilio gratis por compras desde {formatCOP(business.domicilioGratisDesde)} en Villavicencio
        </span>
        <span aria-hidden="true">
          ·
        </span>
        <Link
          href="/legal/terminos#domicilios-en-villavicencio"
          className="inline-flex min-h-11 min-w-11 items-center justify-center font-semibold underline underline-offset-2 hover:no-underline focus-visible:outline-white"
        >
          <span className="md:hidden">T&amp;C</span>
          <span className="hidden md:inline">Aplican términos y condiciones</span>
        </Link>
      </p>
    </div>
  );
}
