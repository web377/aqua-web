// Abierto o cerrado del carrito lateral (solo navegador). Se usa con
// useSyncExternalStore.

export type EstadoPanel = { abierto: boolean; aviso: string };

const CERRADO: EstadoPanel = { abierto: false, aviso: "" };
let estado = CERRADO;
const oyentes = new Set<() => void>();

function cambiar(nuevo: EstadoPanel) {
  estado = nuevo;
  for (const oyente of oyentes) oyente();
}

export function abrirCarrito(aviso = "") {
  cambiar({ abierto: true, aviso });
}

export function cerrarCarrito() {
  if (estado.abierto) cambiar(CERRADO);
}

export function subscribirPanel(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export const leerPanel = () => estado;
export const leerPanelServidor = () => CERRADO;
