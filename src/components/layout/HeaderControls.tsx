"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ExternalLink, Menu, Search, ShoppingCart, X } from "lucide-react";
import { productLines } from "@content/lines";
import { subscribe } from "@/lib/carrito/almacen";
import { abrirCarrito } from "@/lib/carrito/panel";
import { useCarrito } from "@/lib/carrito/useCarrito";
import { infoLinks } from "./nav-links";
import { SearchForm } from "./SearchForm";

const iconButton =
  "inline-flex size-11 items-center justify-center rounded-md text-primary hover:bg-neutral";

// Botones del encabezado: búsqueda (menos de 1024 px), menú (menos de 1280 px)
// y carrito (siempre).
export function HeaderControls() {
  // Es 0 en el servidor y en la primera pasada del cliente, así que no hay
  // diferencias de hidratación; el valor real aparece justo después.
  const { totalUnidades: unidades } = useCarrito();
  // Sube con cada cambio hecho al carrito (no al leer el guardado al cargar):
  // reinicia el rebote del contador.
  const [cambios, setCambios] = useState(0);
  useEffect(() => subscribe(() => setCambios((n) => n + 1)), []);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const searchPanelId = useId();
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Si la ventana crece con un panel abierto, se cierra: un <dialog> modal
  // oculto dejaría el resto de la página inerte. El buscador de celular se
  // oculta desde 1024 px y el menú lateral desde 1280 px.
  useEffect(() => {
    const searchQuery = window.matchMedia("(min-width: 1024px)");
    const menuQuery = window.matchMedia("(min-width: 1280px)");
    function onSearchChange(event: MediaQueryListEvent) {
      if (event.matches) setSearchOpen(false);
    }
    function onMenuChange(event: MediaQueryListEvent) {
      if (event.matches) dialogRef.current?.close();
    }
    searchQuery.addEventListener("change", onSearchChange);
    menuQuery.addEventListener("change", onMenuChange);
    return () => {
      searchQuery.removeEventListener("change", onSearchChange);
      menuQuery.removeEventListener("change", onMenuChange);
    };
  }, []);

  function openMenu() {
    // showModal atrapa el foco, cierra con Escape y deja el resto inerte.
    dialogRef.current?.showModal();
    setMenuOpen(true);
  }

  function closeMenu() {
    dialogRef.current?.close();
  }

  return (
    <div className="ml-auto flex items-center gap-1 lg:ml-0">
      <button
        ref={searchButtonRef}
        type="button"
        aria-label="Buscar"
        aria-expanded={searchOpen}
        aria-controls={searchPanelId}
        onClick={() => setSearchOpen((value) => !value)}
        className={`${iconButton} lg:hidden`}
      >
        <Search aria-hidden="true" className="size-6" />
      </button>

      <Link
        href="/carrito"
        aria-label={`Carrito, ${unidades} ${unidades === 1 ? "unidad" : "unidades"}`}
        className={`${iconButton} pulsable relative`}
        // Sigue siendo un enlace a /carrito (sin JavaScript o en otra pestaña);
        // el clic normal abre el panel, salvo que ya se esté en esa página.
        onClick={(e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || location.pathname === "/carrito") return;
          e.preventDefault();
          abrirCarrito();
        }}
      >
        <ShoppingCart aria-hidden="true" className="size-6" />
        {unidades > 0 && (
          <span
            key={cambios}
            aria-hidden="true"
            className={`${cambios > 0 ? "rebote " : ""}absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-brand-red px-1 text-xs font-bold leading-5 tabular-nums text-white`}
          >
            {unidades > 99 ? "99+" : unidades}
          </span>
        )}
      </Link>

      <button
        ref={menuButtonRef}
        type="button"
        aria-label="Abrir menú"
        aria-expanded={menuOpen}
        aria-haspopup="dialog"
        onClick={openMenu}
        className={`${iconButton} xl:hidden`}
      >
        <Menu aria-hidden="true" className="size-6" />
      </button>

      {/* Buscador de celular: se posiciona respecto al <header>. */}
      <div
        id={searchPanelId}
        hidden={!searchOpen}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setSearchOpen(false);
            searchButtonRef.current?.focus();
          }
        }}
        className="absolute inset-x-0 top-full z-30 border-b border-gray-line bg-white px-4 py-3 shadow-md lg:hidden"
      >
        {searchOpen && (
          <SearchForm
            id="buscar-movil"
            autoFocus
            // El encabezado no se recarga al navegar: hay que cerrar el panel.
            onNavegar={() => setSearchOpen(false)}
          />
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-label="Menú de navegación"
        onClose={() => {
          setMenuOpen(false);
          menuButtonRef.current?.focus();
        }}
        // Clic en el fondo (el propio <dialog>) cierra el panel.
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
        className="panel-izquierda fixed inset-y-0 left-0 m-0 hidden h-full max-h-none w-[85%] max-w-sm flex-col overscroll-contain bg-white p-0 text-ink backdrop:bg-ink/50 open:flex xl:hidden"
      >
        <div className="flex items-center justify-between border-b border-gray-line px-4 py-2">
          <span className="font-bold text-primary">Menú</span>
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={closeMenu}
            className={iconButton}
          >
            <X aria-hidden="true" className="size-6" />
          </button>
        </div>
        <nav
          aria-label="Menú de navegación"
          className="flex-1 overflow-y-auto overscroll-contain px-2 py-2"
        >
          <ul>
            <li>
              <MenuLink href="/" onNavigate={closeMenu}>
                Inicio
              </MenuLink>
            </li>
            {productLines.map((line) => (
              <li key={line.slug}>
                <MenuLink
                  href={`/catalogo?linea=${line.slug}`}
                  onNavigate={closeMenu}
                >
                  {line.name}
                </MenuLink>
              </li>
            ))}
            {infoLinks.map((link) => (
              <li key={link.href}>
                {link.externo ? (
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={closeMenu}
                    className={menuLinkClase}
                  >
                    {link.label}
                    <ExternalLink aria-hidden="true" className="ml-2 size-4" />
                    <span className="sr-only">(abre WhatsApp)</span>
                  </a>
                ) : (
                  <MenuLink href={link.href} onNavigate={closeMenu}>
                    {link.label}
                  </MenuLink>
                )}
              </li>
            ))}
            <li>
              <MenuLink href="/consultar-pedido" onNavigate={closeMenu}>
                Consultar pedido
              </MenuLink>
            </li>
            <li>
              <MenuLink href="/cuenta" onNavigate={closeMenu} prefetch={false}>
                Mi cuenta
              </MenuLink>
            </li>
          </ul>
        </nav>
      </dialog>
    </div>
  );
}

const menuLinkClase =
  "flex min-h-11 items-center rounded-md px-3 text-base font-semibold text-primary hover:bg-neutral";

function MenuLink({
  href,
  onNavigate,
  prefetch,
  children,
}: {
  href: string;
  onNavigate: () => void;
  prefetch?: false;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      // La navegación la hace <Link>; el clic solo cierra el panel.
      onClick={onNavigate}
      className={menuLinkClase}
    >
      {children}
    </Link>
  );
}
