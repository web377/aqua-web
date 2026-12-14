// Tarjetas "Hoy" del inicio del panel. Cada una lleva a la lista ya filtrada.
import Link from "next/link";
import {
  CircleAlert,
  MessageSquareWarning,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { CifrasHoy } from "@/lib/admin/inicio";

type Tarjeta = {
  titulo: string;
  href: string;
  Icono: LucideIcon;
  /** Color del círculo cuando hay pendientes. */
  circulo: string;
  cifra: number | null;
  nota: string;
  alerta: boolean;
};

export function ResumenHoy({
  cifras,
  porVencer,
}: {
  cifras: CifrasHoy;
  porVencer: number;
}) {
  const { porConfirmar, porDespachar, pqrAbiertas, errorRibi } = cifras;
  const tarjetas: Tarjeta[] = [
    {
      titulo: "Pagos por confirmar",
      href: "/admin/pedidos?pestana=por_confirmar",
      Icono: Wallet,
      circulo: "bg-amber-100 text-amber-900",
      cifra: porConfirmar,
      nota: porConfirmar ? "Esperan tu revisión" : "Al día",
      alerta: false,
    },
    {
      titulo: "Pedidos por enviar o entregar",
      href: "/admin/pedidos?pestana=por_despachar",
      Icono: Truck,
      circulo: "bg-green-100 text-green-900",
      cifra: porDespachar,
      nota: porDespachar ? "Ya están pagados" : "Nada por despachar",
      alerta: false,
    },
    {
      titulo: "PQR abiertas",
      href: "/admin/pqr?pestana=abiertas",
      Icono: MessageSquareWarning,
      circulo: "bg-blue-100 text-blue-900",
      cifra: pqrAbiertas,
      nota: porVencer
        ? `${porVencer} por vencer`
        : pqrAbiertas
          ? "Dentro del plazo"
          : "Sin solicitudes",
      alerta: porVencer > 0,
    },
    {
      titulo: "Pedidos con error en Ribi",
      href: "/admin/pedidos?pestana=con_error",
      Icono: CircleAlert,
      circulo: "bg-red-100 text-red-900",
      cifra: errorRibi,
      nota: errorRibi ? "Revisa y reenvía" : "Sin errores",
      alerta: Boolean(errorRibi),
    },
  ];

  return (
    <section aria-labelledby="titulo-hoy" className="aparecer mb-8">
      <h2 id="titulo-hoy" className="acento mb-4 text-lg font-bold text-primary">
        Hoy
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tarjetas.map(({ titulo, href, Icono, circulo, cifra, nota, alerta }) => (
          <li key={titulo}>
            <Link
              href={href}
              className={`pulsable flex h-full flex-col rounded-2xl border bg-white p-5 shadow-suave ${
                alerta ? "border-brand-red" : "border-gray-line"
              }`}
            >
              <span
                className={`inline-flex size-12 items-center justify-center rounded-full ${
                  // Sin pendientes, tono tranquilo.
                  cifra ? circulo : "bg-gray-line/60 text-gray-text"
                }`}
              >
                <Icono aria-hidden="true" className="size-6" />
              </span>
              <span
                className={`mt-3 text-4xl font-bold tabular-nums ${
                  alerta ? "text-brand-red" : cifra ? "text-ink" : "text-gray-text"
                }`}
              >
                {cifra ?? "—"}
              </span>
              <span className="font-semibold text-ink">{titulo}</span>
              <span
                className={`mt-1 text-sm ${alerta ? "font-semibold text-brand-red" : "text-gray-text"}`}
              >
                {cifra === null ? "No pudimos consultarlo" : nota}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
