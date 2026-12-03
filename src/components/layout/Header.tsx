import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { PackageSearch, UserRound } from "lucide-react";
import { business } from "@content/business";
import { HeaderControls } from "./HeaderControls";
import { InfoMenu } from "./InfoMenu";
import { NavLineas, NavLineasSinActivo } from "./NavLineas";
import { SearchForm } from "./SearchForm";

export function Header() {
  return (
    // Pegado arriba con vidrio permanente: arriba se ve blanco porque la
    // página es blanca, así que no hace falta detectar el scroll. El fondo es
    // bg-white/95 (y no /85) porque con menos opacidad el recuadro blanco del
    // logo se notaba al pasar por encima de la sección azul.
    <header className="sticky top-0 z-40 border-b border-gray-line bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 lg:gap-6">
        <Link href="/" className="shrink-0 rounded-md">
          {/* El PNG trae fondo blanco: multiply hace que su recuadro no se note
              sobre el vidrio. */}
          <Image
            src="/brand/logo-aqua-header.png"
            alt={business.tradeName}
            width={895}
            height={487}
            priority
            className="h-10 w-auto mix-blend-multiply lg:h-12"
          />
        </Link>

        <div className="mx-auto hidden w-full max-w-xl lg:block">
          <SearchForm id="buscar" />
        </div>

        <Link
          href="/consultar-pedido"
          className="hidden min-h-11 shrink-0 items-center gap-2 rounded-md px-2 text-sm font-semibold text-primary hover:underline lg:inline-flex"
        >
          <PackageSearch aria-hidden="true" className="size-5" />
          Consultar pedido
        </Link>

        {/* No lee la sesión: así las páginas públicas siguen prerenderizadas. Sin
            precarga, porque /cuenta depende de cada petición. */}
        <Link
          href="/cuenta"
          prefetch={false}
          className="hidden min-h-11 shrink-0 items-center gap-2 rounded-md px-2 text-sm font-semibold text-primary hover:underline lg:inline-flex"
        >
          <UserRound aria-hidden="true" className="size-5" />
          Mi cuenta
        </Link>

        <HeaderControls />
      </div>

      <nav
        aria-label="Principal"
        className="hidden border-t border-gray-line xl:block"
      >
        <ul className="flex flex-wrap items-center justify-center px-2">
          {/* useSearchParams exige Suspense con Cache Components. */}
          <Suspense fallback={<NavLineasSinActivo />}>
            <NavLineas />
          </Suspense>
          <li>
            <InfoMenu />
          </li>
        </ul>
      </nav>
    </header>
  );
}
