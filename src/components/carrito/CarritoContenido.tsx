"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useCarrito } from "@/lib/carrito/useCarrito";
import type {
  EstadoLinea,
  LineaValidada,
  RespuestaValidacion,
} from "@/lib/carrito/validar";
import { formatCOP } from "@/lib/format";
import { SelectorCantidad } from "./SelectorCantidad";

type Resultado = { clave: string; datos?: RespuestaValidacion; error?: true };

const AVISOS: Record<Exclude<EstadoLinea, "ok">, string> = {
  agotado: "Agotado",
  sin_precio: "Ya no tiene precio",
  no_existe: "Este producto ya no está disponible",
};

const enlace =
  "inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline";
const botonSecundario =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-primary px-5 font-semibold text-primary";

// El navegador solo manda { codigo, cantidad }. Todo lo que tiene precio sale
// de la respuesta de /api/carrito/validar.
export function CarritoContenido() {
  const { lineas, cambiarCantidad, quitar, vaciar } = useCarrito();
  // false en el servidor y en la hidratación: así no se muestra "carrito
  // vacío" por un instante antes de leer el carrito guardado.
  const hidratado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [resultado, setResultado] = useState<Resultado | null>(null);
  // Sube con cada "Reintentar" para que el efecto vuelva a pedir los datos
  // aunque las líneas sean las mismas.
  const [intento, setIntento] = useState(0);
  const [confirmando, setConfirmando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const listaRef = useRef<HTMLUListElement>(null);
  const devolverFocoAVaciar = useRef(false);
  const enfocarVacio = useRef(false);

  const clave = JSON.stringify(lineas);

  // Cada vez que cambian las líneas se vuelve a validar con el servidor.
  useEffect(() => {
    if (!hidratado || lineas.length === 0) return;
    const controlador = new AbortController();
    fetch("/api/carrito/validar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lineas }),
      cache: "no-store",
      signal: controlador.signal,
    })
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error("validacion_fallida");
        return respuesta.json() as Promise<RespuestaValidacion>;
      })
      .then((datos) => setResultado({ clave: JSON.stringify(lineas), datos }))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setResultado({ clave: JSON.stringify(lineas), error: true });
      });
    return () => controlador.abort();
  }, [hidratado, lineas, intento]);

  if (!hidratado) return <EsqueletoCarrito />;

  if (lineas.length === 0) {
    return (
      <div className="py-8">
        <p
          tabIndex={-1}
          ref={(el) => {
            if (el && enfocarVacio.current) {
              el.focus();
              enfocarVacio.current = false;
            }
          }}
          className="mb-4 text-lg"
        >
          Tu carrito está vacío.
        </p>
        <Link href="/catalogo" className={enlace}>
          Ver productos
        </Link>
        <p role="status" className="sr-only">
          {mensaje}
        </p>
      </div>
    );
  }

  const vigente = resultado?.clave === clave;
  if (resultado?.error && vigente) {
    return (
      <div className="py-8">
        <p role="alert" className="mb-4 text-lg">
          No pudimos actualizar los precios. Intenta de nuevo.
        </p>
        <button
          type="button"
          onClick={() => {
            setResultado(null);
            setIntento((n) => n + 1);
          }}
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const datos = resultado?.datos;
  if (!datos) return <EsqueletoCarrito />;
  const actualizando = !vigente;

  const cantidadLocal = new Map(lineas.map((l) => [l.codigo, l.cantidad]));
  const filas = datos.lineas.filter((l) => cantidadLocal.has(l.codigo));
  // Se continúa solo si todas las líneas están "ok" y los precios están al día.
  const hayLineasConProblema = filas.some((l) => l.estado !== "ok");
  const puedeContinuar =
    filas.length > 0 && !hayLineasConProblema && !actualizando;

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
        <h2 id="resumen-carrito" className="mb-3 text-xl font-bold text-primary">
          Resumen
        </h2>
        <dl className="flex items-baseline justify-between gap-2">
          <dt className="font-semibold">Subtotal</dt>
          <dd className="text-2xl font-bold tabular-nums text-primary">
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
                className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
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

function FilaCarrito({
  linea,
  cantidad,
  onCantidad,
  onQuitar,
}: {
  linea: LineaValidada;
  cantidad: number;
  onCantidad: (cantidad: number) => void;
  onQuitar: () => void;
}) {
  const nombre = linea.producto?.nombre ?? `Código ${linea.codigo}`;
  const detalle = [linea.presentacion, linea.aroma].filter(Boolean).join(" · ");

  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1">
        {linea.producto ? (
          <Link
            href={`/producto/${linea.producto.slug}?v=${encodeURIComponent(linea.codigo)}`}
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
            <span className="font-semibold tabular-nums text-ink">
              {formatCOP(linea.precioCop as number)}
            </span>
          </p>
        ) : (
          <p className="mt-1 font-semibold text-brand-red">{AVISOS[linea.estado]}</p>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-4 sm:justify-end">
        {linea.estado === "ok" && (
          <>
            <SelectorCantidad
              id={`cantidad-${linea.codigo}`}
              etiqueta={`Cantidad de ${nombre}`}
              ocultarEtiqueta
              valor={cantidad}
              onChange={onCantidad}
            />
            <p className="min-w-28 text-right text-lg font-bold tabular-nums">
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
    <div>
      <p role="status" className="sr-only">
        Cargando tu carrito
      </p>
      <div aria-hidden="true" className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-neutral" />
          ))}
        </div>
        <div className="h-48 animate-pulse rounded-lg bg-neutral" />
      </div>
    </div>
  );
}
