"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Orden } from "@/lib/catalogo/filtrar";
import type { Linea } from "@/lib/catalogo/tipos";

const OPCIONES_ORDEN: { valor: Orden; etiqueta: string }[] = [
  { valor: "nombre", etiqueta: "Nombre (A-Z)" },
  { valor: "precio-asc", etiqueta: "Precio: menor a mayor" },
  { valor: "precio-desc", etiqueta: "Precio: mayor a menor" },
];

const campo =
  "h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink";

type Props = {
  lineas: Linea[];
  linea?: string;
  q?: string;
  orden: Orden;
  hayFiltros: boolean;
};

// Formulario GET: deja el estado en la URL. No envía "pagina", así que al
// aplicar filtros se vuelve a la página 1. Por debajo de 768 px queda plegado
// tras un botón para que los productos se vean primero; desde 768 px siempre
// está visible.
export function FiltrosCatalogo({ lineas, linea, q, orden, hayFiltros }: Props) {
  const [abierto, setAbierto] = useState(false);
  const panelId = useId();
  // Filtros activos: línea, búsqueda y un orden distinto del predeterminado.
  const activos = [linea, q, orden !== "nombre"].filter(Boolean).length;

  return (
    <div className="mb-6">
      {/* Sin JavaScript el botón no puede abrir el panel: se muestra siempre. */}
      <noscript>
        <style>{".filtros-panel{display:grid !important}"}</style>
      </noscript>
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={panelId}
        onClick={() => setAbierto((valor) => !valor)}
        className="mb-4 inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-primary px-4 font-semibold text-primary md:hidden"
      >
        <span>
          Filtrar y ordenar{activos > 0 ? ` (${activos})` : ""}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-5 ${abierto ? "rotate-180" : ""}`}
        />
      </button>

      <form
        id={panelId}
        action="/catalogo"
        method="get"
        className={`filtros-panel ${abierto ? "grid" : "hidden"} gap-4 sm:grid-cols-2 md:grid lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end`}
      >
        <div>
          <label htmlFor="filtro-linea" className="mb-1 block text-sm font-semibold">
            Línea
          </label>
          <select
            id="filtro-linea"
            name="linea"
            defaultValue={linea ?? ""}
            className={campo}
          >
            <option value="">Todas</option>
            {lineas.map((l) => (
              <option key={l.slug} value={l.slug}>
                {l.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filtro-q" className="mb-1 block text-sm font-semibold">
            Buscar
          </label>
          <input
            id="filtro-q"
            name="q"
            type="search"
            defaultValue={q ?? ""}
            autoComplete="off"
            placeholder="Nombre o código"
            className={`${campo} placeholder:text-gray-muted`}
          />
        </div>
        <div>
          <label htmlFor="filtro-orden" className="mb-1 block text-sm font-semibold">
            Ordenar por
          </label>
          <select
            id="filtro-orden"
            name="orden"
            defaultValue={orden}
            className={campo}
          >
            {OPCIONES_ORDEN.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.etiqueta}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
          >
            Aplicar
          </button>
          {hayFiltros && (
            <Link
              href="/catalogo"
              className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
            >
              Limpiar filtros
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}
