import Image from "next/image";
import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { business } from "@content/business";
import { productLines } from "@content/lines";
import { HeaderControls } from "./HeaderControls";
import { InfoMenu } from "./InfoMenu";
import { SearchForm } from "./SearchForm";

const navLink =
  "inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-primary hover:underline";

export function Header() {
  return (
    // Blanco puro: el logo trae fondo blanco y su borde no debe notarse.
    <header className="relative border-b border-gray-line bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 lg:gap-6">
        <Link href="/" className="shrink-0 rounded-md">
          <Image
            src="/brand/logo-aqua-header.png"
            alt={business.tradeName}
            width={895}
            height={487}
            priority
            className="h-10 w-auto lg:h-12"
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

        <HeaderControls />
      </div>

      <nav
        aria-label="Principal"
        className="hidden border-t border-gray-line lg:block"
      >
        <ul className="flex flex-wrap items-center justify-center px-2">
          <li>
            <Link href="/" className={navLink}>
              Inicio
            </Link>
          </li>
          {productLines.map((line) => (
            <li key={line.slug}>
              <Link href={`/catalogo?linea=${line.slug}`} className={navLink}>
                {line.name}
              </Link>
            </li>
          ))}
          <li>
            <InfoMenu />
          </li>
        </ul>
      </nav>
    </header>
  );
}
