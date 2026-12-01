"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { productLines } from "@content/lines";

// Píldora de fondo suave al pasar el mouse o enfocar con teclado.
const enlace =
  "group relative inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-primary no-underline transition-colors hover:bg-primary/[0.08] focus-visible:bg-primary/[0.08]";

// Etiqueta con el nombre completo. Va en posición absoluta, así que no empuja
// a ningún otro ítem; es decorativa porque el enlace ya tiene aria-label.
const etiqueta =
  "pointer-events-none absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-md bg-primary px-2 py-1 text-xs font-medium text-white opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100";

function Lista({ activa }: { activa: string | null }) {
  return (
    <>
      <li>
        <Link href="/" className={enlace}>
          Inicio
        </Link>
      </li>
      {productLines.map((line) => {
        const esActiva = line.slug === activa;
        return (
          <li key={line.slug}>
            <Link
              href={`/catalogo?linea=${line.slug}`}
              aria-label={line.name}
              aria-current={esActiva ? "page" : undefined}
              // La línea de la página actual queda con la píldora fija.
              className={`${enlace} ${esActiva ? "bg-primary/[0.12] ring-1 ring-primary/25" : ""}`}
            >
              {line.shortName}
              <span aria-hidden="true" className={etiqueta}>
                {line.name}
              </span>
            </Link>
          </li>
        );
      })}
    </>
  );
}

/** Versión sin estado activo: se muestra mientras se conoce la URL. */
export function NavLineasSinActivo() {
  return <Lista activa={null} />;
}

export function NavLineas() {
  const pathname = usePathname();
  const linea = useSearchParams().get("linea");
  return <Lista activa={pathname === "/catalogo" ? linea : null} />;
}
