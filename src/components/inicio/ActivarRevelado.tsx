"use client";

import { useEffect } from "react";

// Revela al entrar en pantalla los elementos con [data-revelar]. No dibuja
// nada. Sin JavaScript (o con movimiento reducido) la clase "revelar-listo"
// nunca se agrega y todo el contenido se ve completo desde el principio.
export function ActivarRevelado() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          // Una sola vez: el elemento se queda visible y deja de observarse.
          entrada.target.setAttribute("data-visible", "");
          observador.unobserve(entrada.target);
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -10% 0px" },
    );

    document
      .querySelectorAll("[data-revelar]")
      .forEach((elemento) => observador.observe(elemento));
    // El estado oculto solo se aplica cuando el observador ya está activo.
    document.documentElement.classList.add("revelar-listo");

    return () => {
      observador.disconnect();
      document.documentElement.classList.remove("revelar-listo");
    };
  }, []);

  return null;
}
