"use client";

// Carrito que se abre desde la derecha. <dialog> modal: atrapa el foco, cierra
// con Escape y deja el fondo inerte; el scroll se bloquea desde globals.css.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import {
  abrirCarrito,
  cerrarCarrito,
  leerPanel,
  leerPanelServidor,
  subscribirPanel,
} from "@/lib/carrito/panel";
import { formatCOP } from "@/lib/format";
import { FilaCarrito, FilasCarritoEsqueleto } from "./CarritoContenido";
import { CarritoVacio } from "./CarritoVacio";
import { useCarritoValidado } from "./useCarritoValidado";
import { MetaCarrito } from "./MetaCarrito";
import { SugerenciasCarrito } from "./SugerenciasCarrito";
import { business } from "@content/business";

const boton =
  "inline-flex min-h-11 w-full items-center justify-center rounded-md px-5 font-semibold";

export function CarritoLateral({ pagoEnLinea = false }: { pagoEnLinea?: boolean }) {
  const { abierto, aviso } = useSyncExternalStore(subscribirPanel, leerPanel, leerPanelServidor);
  const dialogo = useRef<HTMLDialogElement>(null);
  // Quien abrió el panel: al cerrar, el foco vuelve ahí.
  const origen = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) {
      origen.current = document.activeElement as HTMLElement | null;
      d.showModal();
    } else if (!abierto && d.open) {
      d.close();
    }
  }, [abierto]);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="titulo-carrito-lateral"
      onClose={() => {
        cerrarCarrito();
        if (origen.current?.isConnected) origen.current.focus();
      }}
      // Clic en el fondo (el propio <dialog>) cierra el panel.
      onClick={(e) => {
        if (e.target === e.currentTarget) cerrarCarrito();
      }}
      className="panel-derecha fixed inset-y-0 left-auto right-0 m-0 hidden h-dvh max-h-none w-full max-w-none flex-col overscroll-contain bg-white p-0 text-ink backdrop:bg-ink/50 open:flex sm:w-[26rem]"
    >
      <div className="flex items-center justify-between border-b border-gray-line px-4 py-2">
        <h2 id="titulo-carrito-lateral" className="text-lg font-bold text-primary">
          Tu carrito
        </h2>
        <button
          type="button"
          aria-label="Cerrar carrito"
          onClick={cerrarCarrito}
          className="inline-flex size-11 items-center justify-center rounded-md text-primary hover:bg-neutral"
        >
          <X aria-hidden="true" className="size-6" />
        </button>
      </div>
      {/* La región existe siempre para que se anuncie el aviso. */}
      <p
        aria-live="polite"
        className={aviso ? "border-b border-gray-line bg-neutral px-4 py-2 font-semibold" : "sr-only"}
      >
        {aviso}
      </p>
      <Suspense>
        <CerrarAlNavegar />
      </Suspense>
      <Contenido abierto={abierto} pagoEnLinea={pagoEnLinea} />
    </dialog>
  );
}

// Aparte y bajo Suspense: usePathname no se conoce al prerenderizar algunas rutas.
function CerrarAlNavegar() {
  const ruta = usePathname();
  useEffect(() => cerrarCarrito(), [ruta]);
  return null;
}

function Contenido({ abierto, pagoEnLinea }: { abierto: boolean; pagoEnLinea: boolean }) {
  const {
    lineas,
    cambiarCantidad,
    quitar,
    datos,
    filas,
    cantidadLocal,
    actualizando,
    fallo,
    hayLineasConProblema,
    puedeContinuar,
    reintentar,
  } = useCarritoValidado(abierto);
  const [mensaje, setMensaje] = useState("");
  const lista = useRef<HTMLDivElement>(null);
  const conDatos = lineas.length > 0 && Boolean(datos) && !fallo;
  const subtotal = datos?.subtotalCop ?? 0;
  const faltaParaMinimo = pagoEnLinea ? Math.max(0, business.pagoEnLineaMinimo - subtotal) : 0;

  return (
    <>
      {/* Arriba y fija: la meta se ve sin importar cuánto se baje en la lista. */}
      {conDatos && (
        <MetaCarrito subtotalCop={subtotal} pagoEnLinea={pagoEnLinea} onNavegar={cerrarCarrito} />
      )}
      <div ref={lista} tabIndex={-1} className="flex-1 overflow-y-auto overscroll-contain px-4">
        {lineas.length === 0 ? (
          // Se monta solo abierto: así no se descarga el índice sin necesidad.
          abierto && (
            <div className="pb-4">
              <CarritoVacio onNavegar={cerrarCarrito} />
            </div>
          )
        ) : fallo ? (
          <div className="py-6">
            <p role="alert" className="mb-3">
              No pudimos actualizar los precios. Intenta de nuevo.
            </p>
            <button type="button" onClick={reintentar} className={`${boton} bg-primary text-white`}>
              Reintentar
            </button>
          </div>
        ) : !datos ? (
          <FilasCarritoEsqueleto />
        ) : (
          <ul
            aria-busy={actualizando}
            className={`divide-y divide-gray-line ${actualizando ? "opacity-60" : ""}`}
          >
            {filas.map((linea) => (
              <FilaCarrito
                key={linea.codigo}
                enPanel
                linea={linea}
                cantidad={cantidadLocal.get(linea.codigo) ?? linea.cantidad}
                onCantidad={(n) => cambiarCantidad(linea.codigo, n)}
                onNavegar={cerrarCarrito}
                onQuitar={() => {
                  lista.current?.focus();
                  setMensaje(`${linea.producto?.nombre ?? "Producto"} quitado del carrito.`);
                  quitar(linea.codigo);
                  // El aviso de "Agregado" deja de ser cierto al quitar.
                  abrirCarrito();
                }}
              />
            ))}
          </ul>
        )}
        {conDatos && (
          <SugerenciasCarrito
            slugsEnCarrito={filas.flatMap((l) => (l.producto ? [l.producto.slug] : []))}
            faltaParaMinimo={faltaParaMinimo}
            onNavegar={cerrarCarrito}
          />
        )}
      </div>

      <div className="space-y-3 border-t border-gray-line p-4">
        {lineas.length > 0 && datos && !fallo && (
          <dl className="flex items-baseline justify-between gap-2">
            <dt className="font-semibold">Subtotal</dt>
            <dd className="text-2xl font-bold tabular-nums text-brand-red">
              {formatCOP(datos.subtotalCop)}
            </dd>
          </dl>
        )}
        {lineas.length > 0 && hayLineasConProblema && (
          <p className="text-sm text-gray-text">
            Quita o ajusta los productos marcados para continuar
          </p>
        )}
        <button
          type="button"
          onClick={cerrarCarrito}
          className={`${boton} border border-primary bg-white text-primary`}
        >
          Seguir comprando
        </button>
        {lineas.length > 0 &&
          (puedeContinuar && !fallo ? (
            <Link
              href="/checkout"
              onClick={cerrarCarrito}
              className={`pulsable ${boton} bg-primary text-white focus-visible:outline-primary`}
            >
              Ir a pagar
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className={`${boton} cursor-not-allowed bg-gray-line text-gray-text`}
            >
              Ir a pagar
            </button>
          ))}
      </div>
      <p role="status" className="sr-only">
        {mensaje}
      </p>
    </>
  );
}
