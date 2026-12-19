"use client";

// Franja fija arriba del carrito: cuánto falta para pagar en línea y, cumplido
// eso, para el domicilio gratis. Una sola meta a la vez para no saturar.
import Link from "next/link";
import { Check } from "lucide-react";
import { business } from "@content/business";
import { metaDelCarrito } from "@/lib/carrito/sugerencias";
import { formatCOP } from "@/lib/format";

const enlaceTerminos =
  "whitespace-nowrap py-1 text-gray-text underline underline-offset-2 hover:text-primary hover:no-underline";

export function MetaCarrito({
  subtotalCop,
  pagoEnLinea,
  onNavegar,
}: {
  subtotalCop: number;
  pagoEnLinea: boolean;
  onNavegar: () => void;
}) {
  const meta = metaDelCarrito(
    subtotalCop,
    pagoEnLinea ? business.pagoEnLineaMinimo : null,
    business.domicilioGratisDesde,
  );
  // Avance de 0 a 1. La barra crece con transform (no con width) para no
  // recalcular el layout en cada cambio de cantidad.
  const avance = meta.tipo === "completo" ? 1 : Math.min(1, subtotalCop / meta.meta);

  const terminos = (
    <Link href="/legal/terminos#domicilios-en-villavicencio" onClick={onNavegar} className={enlaceTerminos}>
      Aplican T&amp;C
    </Link>
  );

  return (
    <div className="border-b border-gray-line bg-neutral px-4 pb-3 pt-2.5">
      {/* Se anuncia el texto, no la barra: la barra solo lo repite. */}
      <p aria-live="polite" className="flex flex-wrap items-baseline gap-x-2 text-sm leading-snug">
        {meta.tipo === "minimo" ? (
          <span>
            El pago en línea es desde {formatCOP(business.pagoEnLineaMinimo)}. Te faltan{" "}
            <strong className="tabular-nums text-primary">{formatCOP(meta.falta)}</strong>.
          </span>
        ) : meta.tipo === "domicilio" ? (
          <>
            <span>
              Te faltan <strong className="tabular-nums text-primary">{formatCOP(meta.falta)}</strong>{" "}
              para domicilio gratis en {business.address.city}.
            </span>
            {terminos}
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <Check aria-hidden="true" strokeWidth={2.5} className="size-4 shrink-0" />
              Tu compra tiene domicilio gratis en {business.address.city}.
            </span>
            {terminos}
          </>
        )}
      </p>
      <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-line">
        <div
          className={`h-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none ${
            meta.tipo === "minimo" ? "bg-brand-red" : "bg-primary"
          }`}
          style={{ transform: `scaleX(${avance})` }}
        />
      </div>
    </div>
  );
}
