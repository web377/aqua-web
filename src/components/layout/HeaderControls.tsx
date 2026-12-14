"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  ExternalLink,
  Menu,
  PackageSearch,
  Search,
  ShoppingCart,
  UserRound,
  X,
} from "lucide-react";
import { productLines } from "@content/lines";
import { subscribe } from "@/lib/carrito/almacen";
import { abrirCarrito } from "@/lib/carrito/panel";
import { useCarrito } from "@/lib/carrito/useCarrito";
import { infoLinks } from "./nav-links";
import { SearchForm } from "./SearchForm";

const iconButton =
  "inline-flex size-11 items-center justify-center rounded-md text-primary hover:bg-neutral";

// Botones del encabezado: búsqueda y carrito (siempre), consultar pedido y mi
// cuenta (desde 1024 px) y menú (menos de 1280 px).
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
  const searchPanelRef = useRef<HTMLDivElement>(null);
  // Sube en cada apertura: el buscador empieza vacío.
  const [aperturas, setAperturas] = useState(0);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Si la ventana crece con el menú abierto, se cierra: un <dialog> modal oculto
  // dejaría el resto de la página inerte. El menú lateral se oculta desde 1280 px.
  useEffect(() => {
    const menuQuery = window.matchMedia("(min-width: 1280px)");
    function onMenuChange(event: MediaQueryListEvent) {
      if (event.matches) dialogRef.current?.close();
    }
    menuQuery.addEventListener("change", onMenuChange);
    return () => menuQuery.removeEventListener("change", onMenuChange);
  }, []);

  useEffect(() => {
    if (searchOpen) searchPanelRef.current?.querySelector("input")?.focus({ preventScroll: true });
  }, [searchOpen, aperturas]);

  function cerrarBusqueda() {
    setSearchOpen(false);
    searchButtonRef.current?.focus();
  }

  // Al salir del campo vacío la búsqueda se cierra y el foco vuelve a la lupa.
  function alSalirDeBusqueda(event: React.FocusEvent<HTMLDivElement>) {
    const panel = event.currentTarget;
    const destino = event.relatedTarget as Element | null;
    if (destino && panel.contains(destino)) return;
    // Se espera al cambio de foco: cambiar de ventana no debe cerrarla.
    setTimeout(() => {
      if (panel.contains(document.activeElement)) return;
      const campo = panel.querySelector("input");
      if (!campo || campo.value.trim()) return;
      setSearchOpen(false);
      // Si se tocó otro campo, no se le quita el foco.
      if (!destino?.matches("input, select, textarea")) searchButtonRef.current?.focus();
    });
  }

  function openMenu() {
    // showModal atrapa el foco, cierra con Escape y deja el resto inerte.
    dialogRef.current?.showModal();
    setMenuOpen(true);
  }

  function closeMenu() {
    dialogRef.current?.close();
  }

  return (
    <div className="ml-auto flex items-center gap-1 lg:relative">
      <button
        ref={searchButtonRef}
        type="button"
        aria-label="Buscar"
        title="Buscar"
        aria-expanded={searchOpen}
        aria-controls={searchPanelId}
        // Sin esto, al pulsarla con la búsqueda abierta el campo perdería el foco
        // (que la cierra) y el clic la volvería a abrir.
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          // Al cerrarla con la lupa, el foco queda en ella.
          event.currentTarget.focus();
          if (!searchOpen) setAperturas((n) => n + 1);
          setSearchOpen(!searchOpen);
        }}
        className={iconButton}
      >
        <Search aria-hidden="true" className="size-6" />
      </button>

      <div className="hidden lg:contents">
        <Link
          href="/consultar-pedido"
          aria-label="Consultar pedido"
          title="Consultar pedido"
          className={`${iconButton} pulsable`}
        >
          <PackageSearch aria-hidden="true" className="size-6" />
        </Link>
        {/* No lee la sesión: así las páginas públicas siguen prerenderizadas. Sin
            precarga, porque /cuenta depende de cada petición. */}
        <Link
          href="/cuenta"
          prefetch={false}
          aria-label="Mi cuenta"
          title="Mi cuenta"
          className={`${iconButton} pulsable`}
        >
          <UserRound aria-hidden="true" className="size-6" />
        </Link>
      </div>

      <Link
        href="/carrito"
        aria-label={`Carrito, ${unidades} ${unidades === 1 ? "unidad" : "unidades"}`}
        title="Carrito"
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

      {/* Buscador: se despliega hacia la izquierda como una barra de carga. En
          escritorio tapa las líneas; en celular, toda la fila. El recorte entra
          desde la derecha y el contenido se desplaza al revés, así queda quieto
          (solo se anima la posición con transform).
          Las dos cajas que recortan son altas (80dvh) para que la lista de
          sugerencias quede dentro: con overflow-x-clip en una caja de la altura
          de la barra, la lista se veía pero los clics caían en lo de abajo. No
          reciben clics; solo la barra. -1.875rem: media barra (60 px). */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 h-[80dvh] -translate-y-[1.875rem] overflow-x-clip lg:left-auto lg:right-full lg:w-[36rem] xl:w-[56rem]">
        <div
          id={searchPanelId}
          ref={searchPanelRef}
          inert={!searchOpen}
          onKeyDown={(event) => {
            if (event.key === "Escape") cerrarBusqueda();
          }}
          onBlur={alSalirDeBusqueda}
          className={`h-full overflow-x-clip ease-out ${
            searchOpen
              ? "translate-x-0 transition-[translate] duration-300"
              : "invisible translate-x-full transition-[translate,visibility] duration-200"
          }`}
        >
          <div
            className={`flex items-center gap-1 bg-white px-4 py-2 transition-[translate] ease-out lg:px-2 ${
              searchOpen
                ? "pointer-events-auto translate-x-0 duration-300"
                : "-translate-x-full duration-200"
            }`}
          >
            <div className="min-w-0 flex-1">
              <SearchForm
                key={aperturas}
                id="buscar"
                // El encabezado no se recarga al navegar: hay que cerrar el panel.
                onNavegar={() => setSearchOpen(false)}
              />
            </div>
            {/* En celular la barra tapa la lupa: se cierra con este botón. */}
            <button
              type="button"
              aria-label="Cerrar búsqueda"
              onClick={cerrarBusqueda}
              className={`${iconButton} shrink-0 lg:hidden`}
            >
              <X aria-hidden="true" className="size-6" />
            </button>
          </div>
        </div>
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
