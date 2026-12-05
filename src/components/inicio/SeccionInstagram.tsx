"use client";

// "Síguenos en Instagram". Sin consentimiento son tarjetas con enlaces y no se
// pide nada a Instagram; con consentimiento, el embed oficial, que se carga
// solo cuando la sección entra en pantalla.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { instagram, type PostInstagram } from "@content/instagram";
import {
  leerEstado,
  leerEstadoServidor,
  subscribir,
} from "@/components/analitica/almacen-consentimiento";
import { botonPrimario, contenedor, seccion, tituloSeccion } from "./estilos";

const SCRIPT = "https://www.instagram.com/embed.js";
const { perfil, posts } = instagram;

declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } };
  }
}

const textoEnlace = (post: PostInstagram) =>
  post.tipo === "reel" ? "Ver reel" : "Ver publicación";

// lucide ya no trae íconos de marcas.
function IconoInstagram({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

// Los embeds se crean a mano porque embed.js reemplaza cada blockquote por un
// iframe: React no debe ser dueño de esos nodos.
function crearEmbed(post: PostInstagram) {
  const cita = document.createElement("blockquote");
  cita.className = "instagram-media";
  cita.dataset.instgrmPermalink = post.url;
  cita.dataset.instgrmVersion = "14";
  cita.style.cssText = "width:100%;min-width:0;margin:0";
  // Si el script no llega (bloqueador), queda el enlace.
  const enlace = document.createElement("a");
  enlace.href = post.url;
  enlace.target = "_blank";
  enlace.rel = "noopener noreferrer";
  enlace.textContent = textoEnlace(post);
  cita.append(enlace);
  const celda = document.createElement("div");
  celda.append(cita);
  return celda;
}

// Una etiqueta que falló nunca vuelve a cargar y, si se queda, impide pedir otra:
// por eso se quita. Se reintenta una sola vez y solo si aún hay embeds en la
// página (si no, se retiró el consentimiento o la persona ya salió).
function cargarScript(reintentar: boolean) {
  const script = document.createElement("script");
  script.src = SCRIPT;
  script.async = true;
  // Cubre los embeds creados mientras el script todavía estaba en camino.
  script.onload = () => window.instgrm?.Embeds.process();
  script.onerror = () => {
    script.remove();
    if (reintentar && document.querySelector("blockquote.instagram-media")) {
      cargarScript(false);
    }
  };
  document.body.append(script);
}

export function SeccionInstagram() {
  const { decision } = useSyncExternalStore(subscribir, leerEstado, leerEstadoServidor);
  const aceptado = decision === "aceptado";
  const seccionRef = useRef<HTMLElement>(null);
  const embeds = useRef<HTMLDivElement>(null);
  const [enPantalla, setEnPantalla] = useState(false);
  const mostrarEmbeds = aceptado && enPantalla;

  useEffect(() => {
    const el = seccionRef.current;
    if (!el) return;
    const observador = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) {
        setEnPantalla(true);
        observador.disconnect();
      }
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    const destino = embeds.current;
    if (!mostrarEmbeds || !destino) return;
    destino.replaceChildren(...posts.map(crearEmbed));
    if (window.instgrm) {
      window.instgrm.Embeds.process();
    } else if (!document.querySelector(`script[src="${SCRIPT}"]`)) {
      cargarScript(true);
    }
    // Al retirar el consentimiento se quitan los embeds.
    return () => destino.replaceChildren();
  }, [mostrarEmbeds]);

  if (posts.length === 0) return null;

  return (
    <section ref={seccionRef} aria-labelledby="titulo-instagram" className={seccion}>
      <div className={contenedor}>
        <h2 id="titulo-instagram" className={tituloSeccion}>
          Síguenos en Instagram
        </h2>
        <p className="mt-2 text-gray-text">@{perfil.usuario}</p>

        <div ref={embeds} className="mt-6 grid items-start gap-4 md:grid-cols-3" hidden={!mostrarEmbeds} />
        {!mostrarEmbeds && (
          <ul className="mt-6 grid gap-4 sm:grid-cols-3">
            {posts.map((post, i) => (
              <li
                key={post.url}
                className="flex flex-col items-center gap-3 rounded-2xl border border-gray-line bg-white p-6 shadow-suave"
              >
                <IconoInstagram className="size-10 text-primary" />
                <a
                  href={post.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
                >
                  {textoEnlace(post)}
                  <span className="sr-only">
                    {" "}
                    {i + 1} de {posts.length} (se abre en una pestaña nueva)
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6">
          <a href={perfil.url} target="_blank" rel="noopener noreferrer" className={botonPrimario}>
            Seguir en Instagram
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        </div>
      </div>
    </section>
  );
}
