"use client";

// Tarjetas de Mi cuenta. La sección activa sale de la URL, que no lleva datos
// personales.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, Package, ShieldCheck, UserRound } from "lucide-react";

const SECCIONES = [
  { href: "/cuenta", texto: "Mis pedidos", Icono: Package },
  { href: "/cuenta/datos", texto: "Mis datos", Icono: UserRound },
  { href: "/cuenta/direcciones", texto: "Direcciones", Icono: MapPin },
  { href: "/cuenta/seguridad", texto: "Seguridad", Icono: ShieldCheck },
];

export function NavCuenta() {
  const ruta = usePathname();
  return (
    <nav aria-label="Mi cuenta">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-1">
        {SECCIONES.map(({ href, texto, Icono }) => {
          // El detalle de un pedido pertenece a "Mis pedidos".
          const activa =
            href === "/cuenta"
              ? ruta === href || ruta.startsWith("/cuenta/pedidos/")
              : ruta === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={activa ? "page" : undefined}
                className={`pulsable flex h-full min-h-20 flex-col items-start justify-center gap-2 rounded-2xl border p-3 font-semibold md:min-h-16 md:flex-row md:items-center md:justify-start md:gap-3 ${
                  activa
                    ? "border-primary bg-primary text-white"
                    : "border-gray-line bg-white text-primary hover:border-primary"
                }`}
              >
                <span
                  className={`inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${
                    activa ? "bg-white/15" : "bg-primary/[0.07]"
                  }`}
                >
                  <Icono aria-hidden="true" className="size-5" />
                </span>
                {texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
