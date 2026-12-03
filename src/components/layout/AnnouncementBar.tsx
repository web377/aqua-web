import Link from "next/link";
import { business } from "@content/business";
import { formatCOP } from "@/lib/format";

export function AnnouncementBar() {
  return (
    <div className="bg-brand-red px-4 text-white">
      {/* En celular el texto y el enlace van en líneas separadas y el "·" se
          oculta; desde 768 px van en una fila separados por el "·". */}
      <p className="mx-auto flex max-w-7xl flex-col items-center justify-center gap-x-1.5 py-1 text-center text-sm md:flex-row md:flex-wrap">
        <span>
          Domicilio gratis por compras desde {formatCOP(business.domicilioGratisDesde)} en Villavicencio
        </span>
        <span aria-hidden="true" className="hidden md:inline">
          ·
        </span>
        <Link
          href="/legal/terminos"
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2 hover:no-underline focus-visible:outline-white"
        >
          Aplican términos y condiciones
        </Link>
      </p>
    </div>
  );
}
