"use client";

import { useId, useState, type ReactNode } from "react";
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
  abrirCarrito(
    cantidadEnCarrito(codigo) !== antes
      ? "Agregado al carrito"
      : "No se pudo agregar: se alcanzó el límite del carrito.",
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

  function alAgregar() {
    agregarYAvisar(agregar, codigo, cantidad, nombre, precioCop);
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
          className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg bg-primary px-4 font-semibold text-white focus-visible:outline-primary"
        >
          Agregar al carrito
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
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => agregarYAvisar(agregar, codigo, 1, nombre, precioCop)}
      aria-label={`Agregar al carrito ${nombre}`}
      className={className}
    >
      {children}
    </button>
  );
}
