"use client";

// Enlace del pie para cambiar la decisión. Es un botón: no navega.
import { idDeAnalitica } from "@/lib/analitica/consentimiento";
import { reabrirAviso } from "./almacen-consentimiento";

export function ConfigurarCookies({ className }: { className: string }) {
  if (!idDeAnalitica(process.env.NEXT_PUBLIC_GA_ID)) return null;
  return (
    <li>
      <button type="button" onClick={reabrirAviso} className={className}>
        Configurar cookies
      </button>
    </li>
  );
}
