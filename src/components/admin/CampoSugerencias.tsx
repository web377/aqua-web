"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Campo de búsqueda con sugerencias (patrón combobox de ARIA), con el mismo
// manejo de teclado que el buscador del encabezado. Va dentro de un formulario:
// sin una opción activa, Enter lo envía como siempre.

const MINIMO_CARACTERES = 2;

export type Sugerencia = {
  clave: string;
  href: string;
  titulo: string;
  detalle?: string;
  imagen?: React.ReactNode;
};

type Props = {
  /** Enlaza el label (que pone quien lo usa); único en la página. */
  id: string;
  name?: string;
  value: string;
  onCambio: (valor: string) => void;
  /** Al enfocar el campo: momento de cargar lo que se vaya a sugerir. */
  onEntrar?: () => void;
  opciones: Sugerencia[];
  /** Lo que se muestra cuando no hay opciones (cargando, vacío o error). */
  mensaje: string;
  etiquetaLista: string;
  maxLength?: number;
  /** Enlace final, por ejemplo "Ver todos los resultados". */
  verTodos?: { href: string; texto: string };
};

export function CampoSugerencias({
  id,
  name,
  value,
  onCambio,
  onEntrar,
  opciones,
  mensaje,
  etiquetaLista,
  maxLength,
  verTodos,
}: Props) {
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(-1);
  const contenedorRef = useRef<HTMLDivElement>(null);

  const visible = abierto && value.trim().length >= MINIMO_CARACTERES;
  const expandido = visible && opciones.length > 0;
  const total = expandido ? opciones.length + (verTodos ? 1 : 0) : 0;
  // Las opciones pueden cambiar solas (llega una respuesta): nunca fuera de rango.
  const marcada = activa < total ? activa : -1;

  const idLista = `${id}-sugerencias`;
  const idOpcion = (i: number) => `${id}-opcion-${i}`;

  function cerrar() {
    setAbierto(false);
    setActiva(-1);
  }

  useEffect(() => {
    if (!visible) return;
    function alPulsarFuera(event: PointerEvent) {
      if (!contenedorRef.current?.contains(event.target as Node)) {
        setAbierto(false);
        setActiva(-1);
      }
    }
    document.addEventListener("pointerdown", alPulsarFuera);
    return () => document.removeEventListener("pointerdown", alPulsarFuera);
  }, [visible]);

  useEffect(() => {
    if (marcada < 0) return;
    document.getElementById(`${id}-opcion-${marcada}`)?.scrollIntoView({ block: "nearest" });
  }, [marcada, id]);

  function alPresionarTecla(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (value.trim().length < MINIMO_CARACTERES) return;
      event.preventDefault();
      if (!visible) {
        setAbierto(true);
        return;
      }
      if (total === 0) return;
      const paso = event.key === "ArrowDown" ? 1 : -1;
      setActiva(
        marcada < 0 ? (paso === 1 ? 0 : total - 1) : (marcada + paso + total) % total,
      );
    } else if (event.key === "Enter") {
      if (marcada < 0) {
        cerrar();
        return;
      }
      event.preventDefault();
      // El clic sobre el <Link> hace la navegación.
      document.getElementById(idOpcion(marcada))?.click();
    } else if (event.key === "Escape" && visible) {
      // El primer Escape solo cierra las sugerencias, sin borrar el texto.
      event.preventDefault();
      event.stopPropagation();
      cerrar();
    }
  }

  const propsOpcion = (i: number) => ({
    id: idOpcion(i),
    role: "option",
    "aria-selected": i === marcada,
    // Se recorren con las flechas, no con Tab.
    tabIndex: -1,
    // Sin precarga: pediría páginas al servidor a medida que se escribe.
    prefetch: false,
    onClick: cerrar,
    onMouseMove: () => setActiva(i),
    className: `flex min-h-11 items-center gap-3 px-3 py-2 ${
      i === marcada ? "bg-neutral ring-2 ring-inset ring-primary" : ""
    }`,
  });

  return (
    <div ref={contenedorRef} className="relative">
      <input
        id={id}
        name={name}
        type="search"
        autoComplete="off"
        spellCheck={false}
        maxLength={maxLength}
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expandido}
        aria-controls={idLista}
        aria-activedescendant={marcada >= 0 ? idOpcion(marcada) : undefined}
        onFocus={() => {
          onEntrar?.();
          setAbierto(true);
        }}
        onClick={() => setAbierto(true)}
        onChange={(event) => {
          onCambio(event.target.value);
          setActiva(-1);
          setAbierto(true);
        }}
        onKeyDown={alPresionarTecla}
        // Salir con Tab cierra; el clic fuera lo maneja el efecto.
        onBlur={(event) => {
          if (event.relatedTarget) cerrar();
        }}
        className="min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink"
      />

      <div
        hidden={!visible}
        // Evita que el campo pierda el foco al pulsar sobre las sugerencias.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute inset-x-0 top-full z-50 mt-1 max-h-[60dvh] overflow-y-auto overscroll-contain rounded-md border border-gray-line bg-white text-left shadow-lg"
      >
        {!expandido && <p className="px-3 py-3 text-sm text-gray-text">{mensaje}</p>}
        <ul id={idLista} role="listbox" aria-label={etiquetaLista} hidden={!expandido}>
          {expandido &&
            opciones.map((opcion, i) => (
              <li key={opcion.clave} role="presentation">
                <Link href={opcion.href} {...propsOpcion(i)}>
                  {opcion.imagen}
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold wrap-anywhere text-ink">
                      {opcion.titulo}
                    </span>
                    {opcion.detalle && (
                      <span className="block text-sm tabular-nums wrap-anywhere text-gray-text">
                        {opcion.detalle}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          {expandido && verTodos && (
            <li role="presentation" className="border-t border-gray-line">
              <Link href={verTodos.href} {...propsOpcion(opciones.length)}>
                <span className="font-semibold text-primary">{verTodos.texto}</span>
              </Link>
            </li>
          )}
        </ul>
      </div>

      <p aria-live="polite" className="sr-only">
        {!visible
          ? ""
          : expandido
            ? `${opciones.length} ${opciones.length === 1 ? "sugerencia" : "sugerencias"}`
            : mensaje}
      </p>
    </div>
  );
}
