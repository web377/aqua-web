"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  House,
  LogOut,
  Menu,
  MessageSquareWarning,
  Package,
  RefreshCw,
  ShoppingBag,
  Star,
  X,
} from "lucide-react";
import { business } from "@content/business";
import { cerrarSesion } from "@/app/admin/acciones";

const SECCIONES = [
  { href: "/admin", label: "Inicio", Icono: House },
  { href: "/admin/pedidos", label: "Pedidos", Icono: ShoppingBag },
  { href: "/admin/productos", label: "Productos", Icono: Package },
  { href: "/admin/destacados", label: "Destacados", Icono: Star },
  { href: "/admin/precios", label: "Precios Ribi", Icono: RefreshCw },
  { href: "/admin/pqr", label: "PQR", Icono: MessageSquareWarning },
];

const botonIcono =
  "inline-flex size-11 items-center justify-center rounded-md text-white hover:bg-white/10 focus-visible:outline-white";

// Barra lateral fija en escritorio; en celular, barra superior con un panel
// lateral (<dialog> modal, como el menú de la tienda).
export function BarraAdmin({
  correo,
  porConfirmar,
}: {
  correo: string;
  porConfirmar: number;
}) {
  const [abierto, setAbierto] = useState(false);
  const botonMenu = useRef<HTMLButtonElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  // Si la ventana crece con el panel abierto, se cierra: un <dialog> modal
  // oculto dejaría el resto de la página inerte.
  useEffect(() => {
    const consulta = window.matchMedia("(min-width: 1024px)");
    function alCambiar(e: MediaQueryListEvent) {
      if (e.matches) dialogo.current?.close();
    }
    consulta.addEventListener("change", alCambiar);
    return () => consulta.removeEventListener("change", alCambiar);
  }, []);

  const cerrar = () => dialogo.current?.close();

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-primary text-white lg:flex">
        <Marca />
        <MenuSecciones porConfirmar={porConfirmar} />
        <Sesion correo={correo} />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-primary px-3 py-2 text-white lg:hidden">
        <button
          ref={botonMenu}
          type="button"
          aria-label="Abrir menú"
          aria-expanded={abierto}
          aria-haspopup="dialog"
          onClick={() => {
            // showModal atrapa el foco, cierra con Escape y deja el resto inerte.
            dialogo.current?.showModal();
            setAbierto(true);
          }}
          className={botonIcono}
        >
          <Menu aria-hidden="true" className="size-6" />
        </button>
        <span className="font-bold">Panel de Aqua</span>
        <span aria-hidden="true" className="size-11" />
      </header>

      <dialog
        ref={dialogo}
        aria-label="Menú del panel"
        onClose={() => {
          setAbierto(false);
          botonMenu.current?.focus();
        }}
        // Clic en el fondo (el propio <dialog>) cierra el panel.
        onClick={(e) => {
          if (e.target === e.currentTarget) cerrar();
        }}
        className="panel-izquierda fixed inset-y-0 left-0 m-0 hidden h-full max-h-none w-[85%] max-w-72 flex-col overscroll-contain bg-primary p-0 text-white backdrop:bg-ink/50 open:flex lg:hidden"
      >
        <div className="flex items-center justify-between pr-2">
          <Marca />
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={cerrar}
            className={botonIcono}
          >
            <X aria-hidden="true" className="size-6" />
          </button>
        </div>
        <MenuSecciones porConfirmar={porConfirmar} alNavegar={cerrar} />
        <Sesion correo={correo} />
      </dialog>
    </>
  );
}

function Marca() {
  return (
    <div className="flex items-center gap-3 px-4 py-4">
      {/* El logo trae fondo blanco: va sobre una pastilla blanca. */}
      <span className="rounded-lg bg-white px-2 py-1">
        <Image
          src="/brand/logo-aqua-header.png"
          alt={business.tradeName}
          width={895}
          height={487}
          className="h-8 w-auto"
        />
      </span>
      <span className="font-bold">
        Panel
        <span aria-hidden="true" className="mt-1 block h-[3px] w-6 rounded-full bg-brand-red" />
      </span>
    </div>
  );
}

function MenuSecciones({
  porConfirmar,
  alNavegar,
}: {
  porConfirmar: number;
  alNavegar?: () => void;
}) {
  const ruta = usePathname();
  return (
    <nav
      aria-label="Panel"
      className="flex-1 overflow-y-auto overscroll-contain px-3 py-2"
    >
      <ul className="space-y-1">
        {SECCIONES.map(({ href, label, Icono }) => {
          // "/admin" solo es activa en Inicio; las demás también en sus subrutas.
          const activa =
            href === "/admin"
              ? ruta === href
              : ruta === href || ruta.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={alNavegar}
                aria-current={activa ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg border-l-4 px-3 font-semibold focus-visible:outline-white ${
                  activa
                    ? "border-white bg-white/15 text-white"
                    : "border-transparent text-white/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icono aria-hidden="true" className="size-5 shrink-0" />
                {label}
                {href === "/admin/pedidos" && porConfirmar > 0 && (
                  <span className="ml-auto rounded-full bg-white px-2 text-sm tabular-nums text-primary">
                    {porConfirmar}
                    <span className="sr-only"> por confirmar pago</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Sesion({ correo }: { correo: string }) {
  return (
    <div className="border-t border-white/20 px-4 py-4">
      <p className="mb-2 truncate text-sm text-white/85" title={correo}>
        {correo}
      </p>
      <form action={cerrarSesion}>
        <button
          type="submit"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-white/40 px-3 font-semibold text-white hover:bg-white/10 focus-visible:outline-white"
        >
          <LogOut aria-hidden="true" className="size-5" />
          Cerrar sesión
        </button>
      </form>
    </div>
  );
}
