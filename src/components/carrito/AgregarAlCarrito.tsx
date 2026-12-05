"use client";

import { useId, useState } from "react";
import { registrarEvento } from "@/lib/analitica/eventos";
import { getSnapshot } from "@/lib/carrito/almacen";
import { abrirCarrito } from "@/lib/carrito/panel";
import { useCarrito } from "@/lib/carrito/useCarrito";
import { SelectorCantidad } from "./SelectorCantidad";

function cantidadEnCarrito(codigo: string): number {
  return getSnapshot().find((l) => l.codigo === codigo)?.cantidad ?? 0;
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

  return (
    <div className="flex flex-col gap-3">
      <SelectorCantidad
        id={idCampo}
        etiqueta="Cantidad"
        valor={cantidad}
        onChange={setCantidad}
        redondeo="rounded-2xl"
      />
      <div>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={alAgregar}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-primary px-5 py-2 font-semibold text-white focus-visible:outline-primary sm:w-auto"
        >
          Agregar al carrito
        </button>
        <noscript>
          <p className="mt-2 text-sm text-gray-text">
            Activa JavaScript para usar el carrito o escríbenos por WhatsApp.
          </p>
        </noscript>
      </div>
    </div>
  );
}
