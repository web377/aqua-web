"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import * as m from "motion/react-m";
import { resorte } from "@/lib/motion/presets";
import { registrarEvento } from "@/lib/analitica/eventos";
import { getSnapshot } from "@/lib/carrito/almacen";
import { abrirCarrito } from "@/lib/carrito/panel";
import { useCarrito } from "@/lib/carrito/useCarrito";
import { SelectorCantidad } from "./SelectorCantidad";

function cantidadEnCarrito(codigo: string): number {
  return getSnapshot().find((l) => l.codigo === codigo)?.cantidad ?? 0;
}

// Misma respuesta en la ficha y en las tarjetas: analítica y panel del carrito
// abierto con el aviso.
function agregarYAvisar(
  agregar: (codigo: string, cantidad: number) => void,
  codigo: string,
  cantidad: number,
  nombre: string,
  precioCop: number,
) {
  const antes = cantidadEnCarrito(codigo);
  agregar(codigo, cantidad);
  const agregadas = cantidadEnCarrito(codigo) - antes;
  if (agregadas > 0) {
    registrarEvento("add_to_cart", [{ codigo, nombre, cantidad: agregadas, precioCop }]);
  }
  // Si la cantidad no cambió, se alcanzó un tope (99 unidades o 50 líneas).
  const cambio = cantidadEnCarrito(codigo) !== antes;
  abrirCarrito(
    cambio ? "Agregado al carrito" : "No se pudo agregar: se alcanzó el límite del carrito.",
  );
  return cambio;
}

// Microinteracción visual: una marca de verificación que salta sobre el botón
// por un momento. Es solo adorno (el aviso real va en el panel del carrito).
function useConfirmacion() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const id = window.setTimeout(() => setVisible(false), 1400);
    return () => window.clearTimeout(id);
  }, [visible]);
  return [visible, () => setVisible(true)] as const;
}

function MarcaAgregado({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <m.span
      aria-hidden="true"
      initial={{ scale: 0.3, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={resorte}
      className="pointer-events-none absolute -right-1.5 -top-1.5 inline-flex size-6 items-center justify-center rounded-full bg-white text-primary shadow-suave ring-2 ring-primary"
    >
      <Check className="size-4" strokeWidth={3} />
    </m.span>
  );
}

// Recibe solo el código de la variante: el servidor valida precio y
// disponibilidad cuando se muestra el carrito.
// nombre y precioCop son solo para la analítica.
export function AgregarAlCarrito({
  codigo,
  nombre,
  precioCop,
}: {
  codigo: string;
  nombre: string;
  precioCop: number;
}) {
  const idCampo = useId();
  const { agregar } = useCarrito();
  const [cantidad, setCantidad] = useState(1);
  const [confirmado, confirmar] = useConfirmacion();

  function alAgregar() {
    if (agregarYAvisar(agregar, codigo, cantidad, nombre, precioCop)) confirmar();
  }

  return (
    <div>
      {/* Una sola fila de 44 px: cantidad compacta y el botón con el resto del
          ancho. La etiqueta "Cantidad" queda para lectores de pantalla. */}
      <div className="flex items-center gap-2">
        <SelectorCantidad
          id={idCampo}
          etiqueta="Cantidad"
          ocultarEtiqueta
          valor={cantidad}
          onChange={setCantidad}
          redondeo="rounded-lg"
        />
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={alAgregar}
          className="relative inline-flex min-h-11 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg bg-primary px-4 font-semibold text-white focus-visible:outline-primary"
        >
          Agregar al carrito
          <MarcaAgregado visible={confirmado} />
        </button>
      </div>
      <noscript>
        <p className="mt-2 text-sm text-gray-text">
          Activa JavaScript para usar el carrito o escríbenos por WhatsApp.
        </p>
      </noscript>
    </div>
  );
}

/** Botón de las tarjetas de producto: agrega una unidad de la única variante. */
export function AgregarDesdeTarjeta({
  codigo,
  nombre,
  precioCop,
  className,
  children,
}: {
  codigo: string;
  nombre: string;
  precioCop: number;
  className: string;
  /** Ícono y texto visibles; el nombre accesible siempre incluye el producto. */
  children: ReactNode;
}) {
  const { agregar } = useCarrito();
  const [confirmado, confirmar] = useConfirmacion();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => {
        if (agregarYAvisar(agregar, codigo, 1, nombre, precioCop)) confirmar();
      }}
      aria-label={`Agregar al carrito ${nombre}`}
      className={`${className} relative`}
    >
      {children}
      <MarcaAgregado visible={confirmado} />
    </button>
  );
}
