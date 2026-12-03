"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { Cargando, Hueso } from "@/components/ui/Esqueleto";
import type { EstadoLinea, LineaValidada } from "@/lib/carrito/validar";
import { formatCOP } from "@/lib/format";
import { CarritoVacio } from "./CarritoVacio";
import { SelectorCantidad } from "./SelectorCantidad";
import { useCarritoValidado } from "./useCarritoValidado";

const AVISOS: Record<Exclude<EstadoLinea, "ok">, string> = {
  agotado: "Agotado",
  sin_precio: "Ya no tiene precio",
  no_existe: "Este producto ya no está disponible",
};

const enlace =
  "inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline";
const botonSecundario =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-primary px-5 font-semibold text-primary";

export function CarritoContenido() {
  // false en el servidor y en la hidratación: así no se muestra "carrito
  // vacío" por un instante antes de leer el carrito guardado.
  const hidratado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const {
    lineas,
    cambiarCantidad,
    quitar,
    vaciar,
    datos,
    filas,
    cantidadLocal,
    actualizando,
    fallo,
    hayLineasConProblema,
    puedeContinuar,
    reintentar,
  } = useCarritoValidado(hidratado);
  const [confirmando, setConfirmando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const listaRef = useRef<HTMLUListElement>(null);
  const devolverFocoAVaciar = useRef(false);
  const enfocarVacio = useRef(false);

  if (!hidratado) return <EsqueletoCarrito />;

  if (lineas.length === 0) {
    return (
      <>
        <CarritoVacio
          refMensaje={(el) => {
            if (el && enfocarVacio.current) {
              el.focus();
              enfocarVacio.current = false;
            }
          }}
        />
        <p role="status" className="sr-only">
          {mensaje}
        </p>
      </>
    );
  }

  if (fallo) {
    return (
      <div className="py-8">
        <p role="alert" className="mb-4 text-lg">
          No pudimos actualizar los precios. Intenta de nuevo.
        </p>
        <button
          type="button"
          onClick={reintentar}
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!datos) return <EsqueletoCarrito />;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]" aria-busy={actualizando}>
      <section aria-label="Productos en el carrito">
        <ul
          ref={listaRef}
          tabIndex={-1}
          className={`divide-y divide-gray-line border-y border-gray-line ${
            actualizando ? "opacity-60" : ""
          }`}
        >
          {filas.map((linea) => (
            <FilaCarrito
              key={linea.codigo}
              linea={linea}
              cantidad={cantidadLocal.get(linea.codigo) ?? linea.cantidad}
              onCantidad={(n) => cambiarCantidad(linea.codigo, n)}
              onQuitar={() => {
                listaRef.current?.focus();
                setMensaje(
                  `${linea.producto?.nombre ?? "Producto"} quitado del carrito.`,
                );
                quitar(linea.codigo);
              }}
            />
          ))}
        </ul>

        <div className="mt-4">
          {confirmando ? (
            <div role="group" aria-label="Confirmar vaciar el carrito" className="flex flex-wrap items-center gap-3">
              <p>¿Vaciar todo el carrito?</p>
              <button
                type="button"
                ref={(el) => el?.focus()}
                onClick={() => {
                  enfocarVacio.current = true;
                  setConfirmando(false);
                  setMensaje("Carrito vaciado.");
                  vaciar();
                }}
                className="inline-flex min-h-11 items-center rounded-md bg-brand-red px-5 font-semibold text-white focus-visible:outline-brand-red"
              >
                Sí, vaciar
              </button>
              <button
                type="button"
                onClick={() => {
                  devolverFocoAVaciar.current = true;
                  setConfirmando(false);
                }}
                className={botonSecundario}
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              ref={(el) => {
                if (el && devolverFocoAVaciar.current) {
                  el.focus();
                  devolverFocoAVaciar.current = false;
                }
              }}
              onClick={() => setConfirmando(true)}
              className={botonSecundario}
            >
              Vaciar carrito
            </button>
          )}
        </div>
      </section>

      <section
        aria-labelledby="resumen-carrito"
        className="h-fit rounded-lg border border-gray-line bg-neutral p-4"
      >
        <h2 id="resumen-carrito" className="acento mb-4 text-xl font-bold text-primary">
          Resumen
        </h2>
        <dl className="flex items-baseline justify-between gap-2">
          <dt className="font-semibold">Subtotal</dt>
          <dd className="text-2xl font-bold tabular-nums text-brand-red">
            {formatCOP(datos.subtotalCop)}
          </dd>
        </dl>
        <p className="mt-2 text-sm text-gray-text">
          El envío se define en el siguiente paso.
        </p>
        {actualizando && (
          <p className="mt-2 text-sm text-gray-text">Actualizando precios…</p>
        )}
        <div className="mt-4 flex flex-col gap-3">
          <div>
            {puedeContinuar ? (
              <Link
                href="/checkout"
                className="pulsable inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
              >
                Continuar con el pedido
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-md bg-gray-line px-5 font-semibold text-gray-text"
                >
                  Continuar con el pedido
                </button>
                {hayLineasConProblema && (
                  <p className="mt-1 text-sm text-gray-text">
                    Quita o ajusta los productos marcados para continuar
                  </p>
                )}
              </>
            )}
          </div>
          <Link href="/catalogo" className={enlace}>
            Seguir comprando
          </Link>
        </div>
      </section>

      <p role="status" className="sr-only">
        {mensaje}
      </p>
    </div>
  );
}

export function FilaCarrito({
  linea,
  cantidad,
  onCantidad,
  onQuitar,
  enPanel = false,
  onNavegar,
}: {
  linea: LineaValidada;
  cantidad: number;
  onCantidad: (cantidad: number) => void;
  onQuitar: () => void;
  /** En el panel lateral va apilada y con ids propios. */
  enPanel?: boolean;
  onNavegar?: () => void;
}) {
  const nombre = linea.producto?.nombre ?? `Código ${linea.codigo}`;
  const detalle = [linea.presentacion, linea.aroma].filter(Boolean).join(" · ");

  return (
    <li
      className={`flex flex-col gap-3 py-4 ${enPanel ? "" : "sm:flex-row sm:items-start sm:justify-between"}`}
    >
      <div className="min-w-0 flex-1">
        {linea.producto ? (
          <Link
            href={`/producto/${linea.producto.slug}?v=${encodeURIComponent(linea.codigo)}`}
            onClick={onNavegar}
            className="inline-flex min-h-11 items-center text-lg font-semibold text-primary underline underline-offset-2 hover:no-underline"
          >
            {nombre}
          </Link>
        ) : (
          <p className="text-lg font-semibold">{nombre}</p>
        )}
        {detalle && <p className="text-sm text-gray-text">{detalle}</p>}
        {linea.estado === "ok" ? (
          <p className="mt-1 text-sm text-gray-text">
            Precio unitario:{" "}
            <span className="font-semibold tabular-nums text-brand-red">
              {formatCOP(linea.precioCop as number)}
            </span>
          </p>
        ) : (
          <p className="mt-1 font-semibold text-brand-red">{AVISOS[linea.estado]}</p>
        )}
      </div>

      <div className={`flex flex-wrap items-end gap-4 ${enPanel ? "justify-between" : "sm:justify-end"}`}>
        {linea.estado === "ok" && (
          <>
            <SelectorCantidad
              id={`${enPanel ? "panel-" : ""}cantidad-${linea.codigo}`}
              etiqueta={`Cantidad de ${nombre}`}
              ocultarEtiqueta
              valor={cantidad}
              onChange={onCantidad}
            />
            <p className="min-w-28 text-right text-lg font-bold tabular-nums text-brand-red">
              <span className="sr-only">Subtotal: </span>
              {formatCOP(linea.subtotalCop as number)}
            </p>
          </>
        )}
        <button
          type="button"
          aria-label={`Quitar ${nombre}`}
          onClick={onQuitar}
          className="inline-flex min-h-11 items-center rounded-md px-3 font-semibold text-primary underline underline-offset-2 hover:no-underline"
        >
          Quitar
        </button>
      </div>
    </li>
  );
}

function EsqueletoCarrito() {
  return (
    <Cargando texto="Cargando tu carrito" className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <FilasCarritoEsqueleto />
      <div className="h-fit space-y-4 rounded-lg border border-gray-line p-4">
        <Hueso className="h-6 w-28" />
        <Hueso className="h-8 w-full" />
        <Hueso className="h-11 w-full" />
      </div>
    </Cargando>
  );
}

export function FilasCarritoEsqueleto() {
  return (
    <div className="divide-y divide-gray-line">
      {[0, 1].map((i) => (
        <div key={i} className="space-y-3 py-4">
          <Hueso className="h-5 w-3/5" />
          <Hueso className="h-4 w-2/5" />
          <div className="flex items-center justify-between gap-4">
            <Hueso className="h-11 w-40" />
            <Hueso className="h-6 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}
