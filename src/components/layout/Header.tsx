import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { business } from "@content/business";
import { HeaderControls } from "./HeaderControls";
import { InfoMenu } from "./InfoMenu";
import { NavLineas, NavLineasSinActivo } from "./NavLineas";

export function Header() {
  return (
    // Pegado arriba con vidrio permanente: arriba se ve blanco porque la
    // página es blanca, así que no hace falta detectar el scroll.
    <header className="sticky top-0 z-[42] border-b border-gray-line bg-white/95 backdrop-blur-md has-[[data-sugerencias=abiertas]]:z-50">
      <div className="relative mx-auto flex max-w-7xl items-center gap-3 px-4 py-1 lg:gap-6">
        <Link href="/" className="shrink-0 rounded-md">
          <Image
            src="/brand/logo-aqua-header.png"
            alt={business.tradeName}
            // Proporción del archivo (3000 × 1665): evita saltos al cargar.
            width={216}
            height={120}
            priority
            className="h-16 w-auto lg:h-[4.5rem]"
          />
        </Link>

        {/* Desde 1280 px las líneas van en la misma fila; antes, en el menú. */}
        <nav aria-label="Principal" className="hidden min-w-0 flex-1 xl:block">
          <ul className="flex flex-wrap items-center justify-center">
            {/* useSearchParams exige Suspense con Cache Components. */}
            <Suspense fallback={<NavLineasSinActivo />}>
              <NavLineas />
            </Suspense>
            <li>
              <InfoMenu />
            </li>
          </ul>
        </nav>

        <HeaderControls />
      </div>
    </header>
  );
}
