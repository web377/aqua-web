"use client";

import { useEffect } from "react";

// Revela al entrar en pantalla los elementos con [data-revelar]. No dibuja nada
// y no toca atributos, clases ni style: el contenido que llega por streaming
// puede no estar hidratado todavía y React fallaría al comparar el HTML. La Web
// Animations API cambia lo que se ve sin cambiar el HTML. Sin JavaScript o con
// movimiento reducido no se anima nada y todo se ve completo.

// Cómo entra cada elemento según el valor de data-revelar. Vacío = subida corta
// (la de siempre). Solo transform y opacidad.
export type EntradaRevelado = "izquierda" | "derecha" | "subir" | "escala" | "giro";
const ENTRADAS: Record<string, string> = {
  "": "translateY(16px)",
  izquierda: "translateX(-72px)",
  derecha: "translateX(72px)",
  subir: "translateY(56px)",
  escala: "translateY(28px) scale(0.9)",
  giro: "translateY(40px) rotate(-3deg)",
};
const VISIBLE = { opacity: 1, transform: "none" };

function ocultoDe(elemento: Element) {
  const tipo = elemento.getAttribute("data-revelar") ?? "";
  return { opacity: 0, transform: ENTRADAS[tipo] ?? ENTRADAS[""] };
}

function retrasoDe(elemento: Element): number {
  const valor = getComputedStyle(elemento).getPropertyValue("--retraso").trim();
  const numero = Number.parseFloat(valor) || 0;
  return valor.endsWith("ms") ? numero : numero * 1000;
}

export function ActivarRevelado() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const procesados = new WeakSet<Element>();
    // Animaciones que mantienen oculto lo que aún no ha entrado en pantalla.
    const esperas = new Map<Element, Animation>();

    const observador = new IntersectionObserver((entradas) => {
      for (const { target, isIntersecting } of entradas) {
        const espera = esperas.get(target);
        if (!isIntersecting || !espera) continue;
        // Una sola vez: deja de esperarse y de observarse.
        esperas.delete(target);
        observador.unobserve(target);
        espera.cancel();
        target.animate([ocultoDe(target), VISIBLE], {
          duration: 1200,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          delay: retrasoDe(target),
          // Oculto durante el retraso; al terminar queda con sus propios estilos.
          fill: "backwards",
        });
      }
    });

    const esperar = (elemento: Element) => {
      const oculto = ocultoDe(elemento);
      esperas.set(elemento, elemento.animate([oculto, oculto], { fill: "forwards" }));
      observador.observe(elemento);
    };

    const nuevos = () =>
      [...document.querySelectorAll("[data-revelar]")].filter((e) => !procesados.has(e));

    // Lo que ya está en pantalla al montar no se toca: evita un parpadeo.
    for (const elemento of nuevos()) {
      procesados.add(elemento);
      const { top, bottom } = elemento.getBoundingClientRect();
      if (!(bottom > 0 && top < window.innerHeight)) esperar(elemento);
    }

    // El contenido que llega después (navegación o carga diferida) también se revela.
    let programado = 0;
    const cambios = new MutationObserver(() => {
      programado ||= requestAnimationFrame(() => {
        programado = 0;
        // Lo que salió del documento sin haberse revelado se suelta.
        for (const [elemento, espera] of esperas) {
          if (elemento.isConnected) continue;
          espera.cancel();
          observador.unobserve(elemento);
          esperas.delete(elemento);
          procesados.delete(elemento);
        }
        for (const elemento of nuevos()) {
          procesados.add(elemento);
          esperar(elemento);
        }
      });
    });
    cambios.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(programado);
      cambios.disconnect();
      observador.disconnect();
      // Nada puede quedar oculto sin quien lo revele.
      for (const espera of esperas.values()) espera.cancel();
      esperas.clear();
    };
  }, []);

  return null;
}
