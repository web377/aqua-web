"use client";

// Aviso de cambios sin guardar. App Router no permite bloquear la navegación,
// así que se intercepta el clic en los enlaces antes de que llegue a <Link>;
// cerrar o recargar la pestaña lo cubre beforeunload. El botón "atrás" del
// navegador no se puede interceptar.
import { useEffect, useState } from "react";

export function useAvisoAlSalir(activo: boolean) {
  // Ruta a la que se quería ir; null = no hay nada pendiente de confirmar.
  const [destino, setDestino] = useState<string | null>(null);

  useEffect(() => {
    if (!activo) return;
    function antesDeCerrar(evento: BeforeUnloadEvent) {
      evento.preventDefault();
    }
    function alPulsar(evento: MouseEvent) {
      if (evento.button !== 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
      const enlace = (evento.target as Element).closest?.("a[href]");
      if (!(enlace instanceof HTMLAnchorElement) || enlace.target === "_blank") return;
      const url = new URL(enlace.href);
      // Otro sitio lo cubre beforeunload; "#" no sale de la página.
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      evento.preventDefault();
      evento.stopPropagation();
      // El menú del panel en celular es un diálogo: se cierra para no tapar.
      document.querySelectorAll("dialog[open]").forEach((d) => (d as HTMLDialogElement).close());
      setDestino(url.pathname + url.search);
    }
    window.addEventListener("beforeunload", antesDeCerrar);
    window.addEventListener("click", alPulsar, true);
    return () => {
      window.removeEventListener("beforeunload", antesDeCerrar);
      window.removeEventListener("click", alPulsar, true);
    };
  }, [activo]);

  return { destino, olvidar: () => setDestino(null) };
}
