// Almacén del carrito en el navegador (solo cliente). Guarda únicamente
// { codigo, cantidad } en localStorage, nunca precios ni nombres. Si
// localStorage falla (modo privado, cuota llena, bloqueado), el carrito sigue
// funcionando en memoria mientras la página esté abierta.
//
// Se usa con useSyncExternalStore: subscribe + getSnapshot + getServerSnapshot.

import {
  agregar as agregarLinea,
  cambiarCantidad as cambiarLinea,
  quitar as quitarLinea,
  sanear,
} from "./carrito";
import type { LineaCarrito } from "./carrito";

const CLAVE = "aqua-carrito-v1";

// Referencia estable para "carrito vacío": useSyncExternalStore compara por
// identidad, y un arreglo nuevo en cada lectura provocaría renders infinitos.
const VACIO: LineaCarrito[] = [];

let enMemoria: LineaCarrito[] = VACIO;
let soloMemoria = false;
let textoLeido: string | null | undefined;
let instantanea: LineaCarrito[] = VACIO;
const oyentes = new Set<() => void>();

function interpretar(texto: string): LineaCarrito[] {
  try {
    // Todo lo leído pasa por sanear(): lo guardado puede haberse editado a mano.
    const lineas = sanear(JSON.parse(texto));
    return lineas.length === 0 ? VACIO : lineas;
  } catch {
    return VACIO;
  }
}

export function getSnapshot(): LineaCarrito[] {
  if (soloMemoria) return enMemoria;
  let texto: string | null;
  try {
    texto = window.localStorage.getItem(CLAVE);
  } catch {
    return enMemoria;
  }
  // Mientras el texto guardado no cambie, se devuelve la misma referencia.
  if (texto !== textoLeido) {
    textoLeido = texto;
    instantanea = texto === null ? VACIO : interpretar(texto);
    enMemoria = instantanea;
  }
  return instantanea;
}

export function getServerSnapshot(): LineaCarrito[] {
  return VACIO;
}

function avisar(): void {
  for (const oyente of oyentes) oyente();
}

function alCambiarAlmacenamiento(evento: StorageEvent): void {
  // key === null: se vació todo el localStorage desde otra pestaña.
  if (evento.key === CLAVE || evento.key === null) avisar();
}

export function subscribe(oyente: () => void): () => void {
  oyentes.add(oyente);
  if (oyentes.size === 1) {
    window.addEventListener("storage", alCambiarAlmacenamiento);
  }
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) {
      window.removeEventListener("storage", alCambiarAlmacenamiento);
    }
  };
}

function escribir(lineas: LineaCarrito[]): void {
  const nuevas = sanear(lineas);
  const resultado = nuevas.length === 0 ? VACIO : nuevas;
  enMemoria = resultado;
  if (!soloMemoria) {
    try {
      const texto = JSON.stringify(resultado);
      window.localStorage.setItem(CLAVE, texto);
      textoLeido = texto;
      instantanea = resultado;
    } catch {
      soloMemoria = true;
    }
  }
  avisar();
}

export function agregarAlCarrito(codigo: string, cantidad: number): void {
  escribir(agregarLinea(getSnapshot(), codigo, cantidad));
}

export function cambiarCantidadEnCarrito(codigo: string, cantidad: number): void {
  escribir(cambiarLinea(getSnapshot(), codigo, cantidad));
}

export function quitarDelCarrito(codigo: string): void {
  escribir(quitarLinea(getSnapshot(), codigo));
}

export function vaciarCarrito(): void {
  escribir(VACIO);
}
