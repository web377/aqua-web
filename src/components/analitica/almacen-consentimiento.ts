// Un solo consentimiento para Google Analytics y los embeds de Instagram.
// Estado del consentimiento en el navegador: la decisión guardada y si se pidió
// volver a mostrar el aviso desde el pie.
import { instagram } from "@content/instagram";
import {
  CLAVE_CONSENTIMIENTO,
  guardarDecision,
  idDeAnalitica,
  leerDecision,
  type Decision,
} from "@/lib/analitica/consentimiento";

export type EstadoConsentimiento = {
  /** false en el servidor: ahí todavía no se sabe si hay que preguntar. */
  listo: boolean;
  decision: Decision | null;
  reabierto: boolean;
};

/** Sin Analytics ni publicaciones no hay nada que consentir. */
export const HAY_COOKIES_DE_TERCEROS =
  idDeAnalitica(process.env.NEXT_PUBLIC_GA_ID) !== null || instagram.posts.length > 0;

const SERVIDOR: EstadoConsentimiento = { listo: false, decision: null, reabierto: false };
let estado: EstadoConsentimiento | null = null;
const oyentes = new Set<() => void>();

export function leerEstado(): EstadoConsentimiento {
  if (!estado) {
    let texto: string | null = null;
    try {
      texto = window.localStorage.getItem(CLAVE_CONSENTIMIENTO);
    } catch {
      // Almacenamiento bloqueado: se pregunta y la decisión dura la visita.
    }
    estado = { listo: true, decision: leerDecision(texto, Date.now()), reabierto: false };
  }
  return estado;
}

export const leerEstadoServidor = () => SERVIDOR;

export function subscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

function cambiar(nuevo: EstadoConsentimiento) {
  estado = nuevo;
  oyentes.forEach((oyente) => oyente());
}

export function decidir(decision: Decision) {
  try {
    window.localStorage.setItem(CLAVE_CONSENTIMIENTO, guardarDecision(decision, Date.now()));
  } catch {
    // Sin almacenamiento, vale solo para esta visita.
  }
  cambiar({ listo: true, decision, reabierto: false });
}

export function reabrirAviso() {
  cambiar({ ...leerEstado(), reabierto: true });
}
