"use client";

import { useEffect } from "react";

// Revela al entrar en pantalla los elementos con [data-revelar]. No dibuja
// nada. Sin JavaScript (o con movimiento reducido) la clase "revelar-listo"
// nunca se agrega y todo el contenido se ve completo desde el principio.
export function ActivarRevelado() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observador = new IntersectionObserver((entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        // Una sola vez: el elemento se queda visible y deja de observarse.
        entrada.target.setAttribute("data-visible", "");
        observador.unobserve(entrada.target);
      }
    });
    const pendientes = () =>
      document.querySelectorAll("[data-revelar]:not([data-visible])");

    // Lo que ya está en pantalla al cargar no se oculta: evita un parpadeo.
    for (const elemento of pendientes()) {
      if (elemento.getBoundingClientRect().top < window.innerHeight) {
        elemento.setAttribute("data-visible", "");
      } else {
        observador.observe(elemento);
      }
    }
    // El estado oculto solo se aplica cuando el observador ya está activo.
    document.documentElement.classList.add("revelar-listo");

    // El contenido que llega después (navegación o carga diferida) también se observa.
    let programado = 0;
    const cambios = new MutationObserver(() => {
      programado ||= requestAnimationFrame(() => {
        programado = 0;
        for (const elemento of pendientes()) observador.observe(elemento);
      });
    });
    cambios.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(programado);
      cambios.disconnect();
      observador.disconnect();
      document.documentElement.classList.remove("revelar-listo");
    };
  }, []);

  return null;
}
