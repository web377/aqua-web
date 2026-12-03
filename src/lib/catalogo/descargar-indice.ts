// Descarga del índice liviano de productos (solo navegador).

import type { ProductoIndice } from "./indice";

// El buscador y el carrito comparten una sola descarga mientras la página siga
// abierta.
let descarga: Promise<ProductoIndice[]> | null = null;

export function descargarIndice(): Promise<ProductoIndice[]> {
  descarga ??= fetch("/api/catalogo/indice")
    .then((respuesta) => {
      if (!respuesta.ok) throw new Error("indice_no_disponible");
      return respuesta.json() as Promise<ProductoIndice[]>;
    })
    .catch((error: unknown) => {
      // Se olvida el intento fallido para reintentar en el próximo foco.
      descarga = null;
      throw error;
    });
  return descarga;
}
