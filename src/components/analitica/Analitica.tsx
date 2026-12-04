"use client";

// Aviso de consentimiento (Google Analytics e Instagram) y carga de Analytics.
// Su script solo se carga después de aceptar y fuera de las zonas privadas.
import { GoogleAnalytics } from "@next/third-parties/google";
import Link from "next/link";
import { instagram } from "@content/instagram";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useSyncExternalStore } from "react";
import {
  idDeAnalitica,
  rutaSinAnalitica,
  textoAvisoCookies,
  type Decision,
} from "@/lib/analitica/consentimiento";
import {
  HAY_COOKIES_DE_TERCEROS,
  decidir,
  leerEstado,
  leerEstadoServidor,
  subscribir,
} from "./almacen-consentimiento";

const ID = idDeAnalitica(process.env.NEXT_PUBLIC_GA_ID);

// Los dos botones son iguales: rechazar cuesta lo mismo que aceptar.
const boton =
  "pulsable inline-flex min-h-11 flex-1 items-center justify-center rounded-md border border-primary bg-white px-5 font-semibold text-primary sm:min-w-32 sm:flex-none";

let vigilando = false;

// Una vez cargado, el script sigue en memoria al navegar. La marca "ga-disable"
// debe cambiar antes de que Google registre la página nueva, por eso se envuelve
// el historial antes de cargarlo y no se espera a que React vuelva a pintar.
function vigilarRutas(id: string) {
  const marcar = (ruta: string) => {
    (window as unknown as Record<string, boolean>)[`ga-disable-${id}`] =
      rutaSinAnalitica(ruta) || leerEstado().decision !== "aceptado";
  };
  marcar(window.location.pathname);
  if (vigilando) return;
  vigilando = true;
  for (const metodo of ["pushState", "replaceState"] as const) {
    const original = window.history[metodo].bind(window.history);
    window.history[metodo] = (datos, titulo, url) => {
      if (url) marcar(new URL(url, window.location.href).pathname);
      original(datos, titulo, url);
    };
  }
  window.addEventListener("popstate", () => marcar(window.location.pathname), true);
}

function borrarCookiesDeGoogle() {
  const dominios = ["", window.location.hostname];
  // Google las deja en el dominio principal (".ejemplo.com").
  const partes = window.location.hostname.split(".");
  for (let i = 0; i < partes.length - 1; i++) dominios.push(`.${partes.slice(i).join(".")}`);
  for (const cookie of document.cookie.split(";")) {
    const nombre = cookie.split("=")[0].trim();
    if (!nombre.startsWith("_ga")) continue;
    for (const dominio of dominios) {
      document.cookie = `${nombre}=; Max-Age=0; path=/${dominio ? `; domain=${dominio}` : ""}`;
    }
  }
}

export function Analitica() {
  if (!HAY_COOKIES_DE_TERCEROS) return null;
  return (
    // usePathname exige Suspense en rutas con parámetros.
    <Suspense>
      <Aviso id={ID} />
    </Suspense>
  );
}

/** `id` es null si no hay Analytics (solo Instagram). */
function Aviso({ id }: { id: string | null }) {
  const ruta = usePathname();
  const { listo, decision, reabierto } = useSyncExternalStore(
    subscribir,
    leerEstado,
    leerEstadoServidor,
  );
  const region = useRef<HTMLElement>(null);
  const privada = rutaSinAnalitica(ruta);
  const cargar = decision === "aceptado" && !privada;

  useEffect(() => {
    if (listo && id) vigilarRutas(id);
  }, [id, listo, decision, ruta]);

  // Al abrirlo desde el pie, el foco va al aviso.
  useEffect(() => {
    if (reabierto) region.current?.focus();
  }, [reabierto]);

  function elegir(nueva: Decision) {
    const habiaAceptado = decision === "aceptado";
    decidir(nueva);
    if (habiaAceptado && nueva === "rechazado") {
      // Recargar es la forma segura de quitar un script que ya corría.
      if (id) vigilarRutas(id);
      borrarCookiesDeGoogle();
      window.location.reload();
    }
  }

  const visible = listo && (reabierto || (decision === null && !privada));

  return (
    <>
      {cargar && id && <GoogleAnalytics gaId={id} />}
      {visible && (
        <section
          ref={region}
          tabIndex={-1}
          aria-labelledby="titulo-consentimiento"
          className="aparecer fixed inset-x-3 bottom-3 z-40 mx-auto max-w-3xl rounded-2xl border border-gray-line bg-white p-4 text-ink shadow-suave"
        >
          <h2 id="titulo-consentimiento" className="font-bold text-primary">
            Cookies
          </h2>
          <p className="text-sm">
            {textoAvisoCookies(id !== null, instagram.posts.length > 0)}
          </p>
          <Link
            href="/legal/cookies"
            className="flex min-h-11 w-fit items-center text-sm font-semibold text-primary underline underline-offset-2"
          >
            Política de cookies
          </Link>
          {decision && (
            <p className="mb-2 text-sm text-gray-text">
              Tu elección actual: {decision === "aceptado" ? "aceptadas" : "rechazadas"}.
            </p>
          )}
          <div className="flex gap-3 sm:justify-end">
            <button type="button" onClick={() => elegir("aceptado")} className={boton}>
              Aceptar
            </button>
            <button type="button" onClick={() => elegir("rechazado")} className={boton}>
              Rechazar
            </button>
          </div>
        </section>
      )}
    </>
  );
}
