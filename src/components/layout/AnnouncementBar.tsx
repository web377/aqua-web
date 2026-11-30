import Link from "next/link";
import { formatCOP } from "@/lib/format";

export function AnnouncementBar() {
  return (
    <div className="bg-primary px-4 text-white">
      <p className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-1.5 py-1 text-center text-sm">
        <span>
          Domicilio gratis por compras desde {formatCOP(150000)} en
          Villavicencio ·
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
