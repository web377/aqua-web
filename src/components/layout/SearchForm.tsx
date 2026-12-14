"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, SearchX } from "lucide-react";
import {
  ICONOS_LINEA,
  ICONO_POR_DEFECTO,
} from "@/components/inicio/iconos-linea";
import { descargarIndice } from "@/lib/catalogo/descargar-indice";
import { coincideBusqueda } from "@/lib/catalogo/filtrar";
import type { ProductoIndice } from "@/lib/catalogo/indice";
import { formatCOP } from "@/lib/format";
import { urlFoto } from "@/lib/imagenes/url";

const MINIMO_CARACTERES = 2;
const MAXIMO_SUGERENCIAS = 6;

type SearchFormProps = {
  /** Se usa para enlazar label e input; debe ser único en la página. */
  id: string;
  /** Al elegir una sugerencia: el encabezado de celular cierra su panel. */
  onNavegar?: () => void;
};

// Sigue siendo un formulario GET a /catalogo (funciona sin JavaScript); con
// JavaScript agrega sugerencias con el patrón combobox de ARIA.
export function SearchForm({ id, onNavegar }: SearchFormProps) {
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(-1);
  const [indice, setIndice] = useState<ProductoIndice[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const consulta = texto.trim();
  const visible = abierto && consulta.length >= MINIMO_CARACTERES;
  // Se filtra en el navegador: escribir no genera peticiones al servidor.
  const sugerencias =
    visible && indice
      ? indice
          .filter((p) => coincideBusqueda(p.nombre, p.codigos, consulta))
          .slice(0, MAXIMO_SUGERENCIAS)
      : [];
  const expandido = sugerencias.length > 0;
  // La última opción es "Ver todos los resultados".
  const totalOpciones = expandido ? sugerencias.length + 1 : 0;

  const idLista = `${id}-sugerencias`;
  const idOpcion = (i: number) => `${id}-opcion-${i}`;

  let mensaje = "";
  if (visible && !expandido) {
    if (indice) mensaje = `No encontramos productos con «${consulta}»`;
    else if (fallo) {
      mensaje =
        "No pudimos cargar las sugerencias. Presiona Enter para buscar en el catálogo.";
    } else mensaje = "Cargando sugerencias…";
  }

  function cargar() {
    if (indice) return;
    setFallo(false);
    descargarIndice().then(setIndice, () => setFallo(true));
  }

  function cerrar() {
    setAbierto(false);
    setActiva(-1);
  }

  function elegir() {
    cerrar();
    onNavegar?.();
  }

  useEffect(() => {
    if (!visible) return;
    function alPulsarFuera(event: PointerEvent) {
      const destino = event.target as Element;
      // El velo cierra en su propio clic: si se quitara al presionar, el clic
      // (sobre todo con toque) caería en lo que está debajo.
      if (destino.closest("[data-velo-busqueda]")) return;
      if (!contenedorRef.current?.contains(destino)) {
        setAbierto(false);
        setActiva(-1);
      }
    }
    document.addEventListener("pointerdown", alPulsarFuera);
    return () => document.removeEventListener("pointerdown", alPulsarFuera);
  }, [visible]);

  // La opción activa se mantiene a la vista al recorrer con las flechas.
  useEffect(() => {
    if (activa < 0) return;
    document
      .getElementById(`${id}-opcion-${activa}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activa, id]);

  function alPresionarTecla(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (consulta.length < MINIMO_CARACTERES) return;
      event.preventDefault();
      if (!visible) {
        setAbierto(true);
        return;
      }
      if (totalOpciones === 0) return;
      const paso = event.key === "ArrowDown" ? 1 : -1;
      setActiva((actual) =>
        actual < 0
          ? paso === 1
            ? 0
            : totalOpciones - 1
          : (actual + paso + totalOpciones) % totalOpciones,
      );
    } else if (event.key === "Enter") {
      // Sin opción activa, Enter envía el formulario como siempre.
      if (!expandido || activa < 0) return;
      event.preventDefault();
      // El clic sobre el <Link> hace la navegación.
      document.getElementById(idOpcion(activa))?.click();
    } else if (event.key === "Escape" && visible) {
      // El primer Escape solo cierra las sugerencias: no borra el texto ni
      // cierra el panel de búsqueda de celular.
      event.preventDefault();
      event.stopPropagation();
      cerrar();
    }
  }

  const claseOpcion = (i: number) =>
    `flex min-h-11 items-center gap-3 px-3 py-2 ${
      i === activa ? "bg-neutral ring-2 ring-inset ring-primary" : ""
    }`;

  const propsOpcion = (i: number) => ({
    id: idOpcion(i),
    role: "option",
    "aria-selected": i === activa,
    // Se recorren con las flechas, no con Tab.
    tabIndex: -1,
    // Sin precarga: pediría páginas al servidor a medida que se escribe.
    prefetch: false,
    onClick: elegir,
    onMouseMove: () => setActiva(i),
    className: claseOpcion(i),
  });

  return (
    <form action="/catalogo" method="get" role="search" className="w-full">
      <label htmlFor={id} className="sr-only">
        Buscar productos
      </label>
      {/* data-sugerencias: el encabezado sube sobre el velo y el aviso de
          cookies mientras la lista está abierta (ver Header). */}
      <div
        ref={contenedorRef}
        data-sugerencias={visible ? "abiertas" : undefined}
        className="relative"
      >
        <div className="flex">
          <input
            id={id}
            name="q"
            type="search"
            placeholder="Buscar por nombre o código"
            autoComplete="off"
            // El mismo tope que aplica /catalogo a la búsqueda.
            maxLength={100}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={expandido}
            aria-controls={idLista}
            aria-activedescendant={
              expandido && activa >= 0 ? idOpcion(activa) : undefined
            }
            onFocus={() => {
              cargar();
              setAbierto(true);
            }}
            onClick={() => setAbierto(true)}
            onChange={(event) => {
              // Por si el campo ya tenía el foco antes de cargar JavaScript.
              cargar();
              setTexto(event.target.value);
              setActiva(-1);
              setAbierto(true);
            }}
            onKeyDown={alPresionarTecla}
            onBlur={(event) => {
              // Salir con Tab cierra; el clic fuera lo maneja el efecto.
              const destino = event.relatedTarget;
              if (destino && !panelRef.current?.contains(destino)) cerrar();
            }}
            className="h-11 min-w-0 flex-1 rounded-l-full border border-r-0 border-gray-muted bg-white pl-5 pr-3 text-base text-ink placeholder:text-gray-muted"
          />
          <button
            type="submit"
            aria-label="Buscar"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-r-full bg-primary pr-1 text-white focus-visible:outline-primary"
          >
            <Search aria-hidden="true" className="size-5" />
          </button>
        </div>

        <div
          ref={panelRef}
          hidden={!visible}
          // Evita que el campo pierda el foco al pulsar sobre las sugerencias.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-[60dvh] overflow-y-auto overscroll-contain rounded-2xl border border-gray-line bg-white text-left shadow-lg"
        >
          {mensaje &&
            (!indice && !fallo ? (
              // Cargando: filas con la forma de las sugerencias.
              <div aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex min-h-11 items-center gap-3 px-3 py-2">
                    <div className="esqueleto size-11 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="esqueleto h-4 w-3/4" />
                      <div className="esqueleto h-3 w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-3 py-4 text-center">
                {indice && (
                  <SearchX
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="mx-auto mb-2 size-10 text-primary"
                  />
                )}
                <p className="text-sm wrap-anywhere text-gray-text">{mensaje}</p>
                {indice && (
                  <Link
                    href="/catalogo"
                    prefetch={false}
                    onClick={elegir}
                    className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2"
                  >
                    Ver todo el catálogo
                  </Link>
                )}
              </div>
            ))}
          <ul
            id={idLista}
            role="listbox"
            aria-label="Sugerencias de productos"
            hidden={!expandido}
          >
            {sugerencias.map((producto, i) => {
              // Sin foto va el marcador con el ícono de la línea.
              const foto = urlFoto(producto.foto);
              const Icono = ICONOS_LINEA[producto.linea] ?? ICONO_POR_DEFECTO;
              return (
                <li key={producto.slug} role="presentation">
                  <Link href={`/producto/${producto.slug}`} {...propsOpcion(i)}>
                    {foto ? (
                      <Image
                        src={foto}
                        alt=""
                        width={44}
                        height={44}
                        className="size-11 shrink-0 rounded-md bg-white object-contain"
                      />
                    ) : (
                      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-md bg-primary/10">
                        <Icono aria-hidden="true" className="size-5 text-primary" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold wrap-anywhere text-ink">
                        {producto.nombre}
                      </span>
                      <span className="block text-sm tabular-nums text-gray-text">
                        {producto.precioDesde === null
                          ? "Consultar precio"
                          : `desde ${formatCOP(producto.precioDesde)}`}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
            {expandido && (
              <li role="presentation" className="border-t border-gray-line">
                <Link
                  href={`/catalogo?q=${encodeURIComponent(consulta)}`}
                  {...propsOpcion(sugerencias.length)}
                >
                  <span className="font-semibold text-primary">
                    Ver todos los resultados
                  </span>
                </Link>
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* Velo invisible sobre la página: nada de lo que está debajo reacciona
          al mouse, y un clic fuera solo cierra la lista. Va en el body porque
          el backdrop-filter del encabezado encierra los elementos fixed.
          "visible" solo es cierto en el navegador. */}
      {visible &&
        createPortal(
          <div
            data-velo-busqueda
            aria-hidden="true"
            onClick={cerrar}
            className="fixed inset-0 z-[45]"
          />,
          document.body,
        )}

      <p aria-live="polite" className="sr-only">
        {expandido
          ? `${sugerencias.length} ${sugerencias.length === 1 ? "sugerencia" : "sugerencias"}`
          : mensaje}
      </p>
    </form>
  );
}
