"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  agregarAlCarrito,
  cambiarCantidadEnCarrito,
  getServerSnapshot,
  getSnapshot,
  quitarDelCarrito,
  subscribe,
  vaciarCarrito,
} from "./almacen";
import { totalUnidades } from "./carrito";

// En el servidor y en la primera pasada de hidratación las líneas son [] (así
// no hay diferencias con el HTML); enseguida se lee el carrito real.
export function useCarrito() {
  const lineas = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo(
    () => ({
      lineas,
      agregar: agregarAlCarrito,
      cambiarCantidad: cambiarCantidadEnCarrito,
      quitar: quitarDelCarrito,
      vaciar: vaciarCarrito,
      totalUnidades: totalUnidades(lineas),
    }),
    [lineas],
  );
}
