// Eventos de comercio para Google Analytics. Solo salen estos campos: nunca
// nombre, correo, documento, teléfono, dirección ni número de pedido.

import {
  CLAVE_CONSENTIMIENTO,
  idDeAnalitica,
  leerDecision,
  rutaSinAnalitica,
} from "./consentimiento";

export type NombreEvento =
  | "view_item"
  | "add_to_cart"
  | "begin_checkout"
  | "pedido_creado"
  | "pago_aprobado";

export type ProductoDeEvento = {
  codigo: string;
  /** Nombre del producto del catálogo. */
  nombre: string;
  cantidad: number;
  precioCop: number;
};

/**
 * Arma los parámetros copiando campo por campo: aunque llegue un objeto con más
 * datos, no viajan. Sin `valorCop`, el valor es la suma de los productos.
 */
export function parametrosEvento(productos: ProductoDeEvento[], valorCop?: number) {
  const items = productos.map((p) => ({
    item_id: p.codigo,
    item_name: p.nombre,
    quantity: p.cantidad,
    price: p.precioCop,
  }));
  return {
    currency: "COP" as const,
    value: valorCop ?? items.reduce((suma, i) => suma + i.price * i.quantity, 0),
    items,
  };
}

declare global {
  interface Window {
    gtag?: (...argumentos: unknown[]) => void;
  }
}

/** No hace nada sin identificador, sin consentimiento o en zonas privadas. */
export function registrarEvento(
  nombre: NombreEvento,
  productos: ProductoDeEvento[],
  valorCop?: number,
): void {
  if (!idDeAnalitica(process.env.NEXT_PUBLIC_GA_ID) || typeof window === "undefined") return;
  // pago_aprobado sale sin productos: al volver de Mercado Pago el carrito ya no
  // se conoce, y el evento no lleva ningún dato del pedido ni del comprador.
  if (
    (productos.length === 0 && nombre !== "pago_aprobado") ||
    rutaSinAnalitica(window.location.pathname)
  ) {
    return;
  }
  let texto: string | null = null;
  try {
    texto = window.localStorage.getItem(CLAVE_CONSENTIMIENTO);
  } catch {
    return;
  }
  if (leerDecision(texto, Date.now()) !== "aceptado") return;

  const parametros = productos.length > 0 ? parametrosEvento(productos, valorCop) : {};
  // El script de Google carga después de la página: se espera un momento.
  let intentos = 40;
  const enviar = () => {
    if (window.gtag) window.gtag("event", nombre, parametros);
    else if (--intentos > 0) window.setTimeout(enviar, 250);
  };
  enviar();
}
