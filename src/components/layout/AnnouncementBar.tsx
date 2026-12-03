import Link from "next/link";
import { business } from "@content/business";
import { formatCOP } from "@/lib/format";

export function AnnouncementBar() {
  return (
    <div className="bg-brand-red px-2 text-white md:px-4">
      {/* En celular todo cabe en una línea con textos cortos y sin el "·"; la
          letra se encoge en pantallas muy angostas para no partirse. */}
      <p className="mx-auto flex max-w-7xl items-center justify-center gap-x-2 whitespace-nowrap py-1 text-center text-[length:min(0.75rem,3.1vw)] md:flex-wrap md:gap-x-1.5 md:whitespace-normal md:text-sm">
        <span className="md:hidden">
          Domicilio gratis desde {formatCOP(business.domicilioGratisDesde)} en Villavicencio
        </span>
        <span className="hidden md:inline">
          Domicilio gratis por compras desde {formatCOP(business.domicilioGratisDesde)} en Villavicencio
        </span>
        <span aria-hidden="true" className="hidden md:inline">
          ·
        </span>
        <Link
          href="/legal/terminos"
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2 hover:no-underline focus-visible:outline-white"
        >
          <span className="md:hidden">Aplican T&amp;C</span>
          <span className="hidden md:inline">Aplican términos y condiciones</span>
        </Link>
      </p>
    </div>
  );
}
