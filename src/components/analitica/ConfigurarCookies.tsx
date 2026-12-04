"use client";

// Enlace del pie para cambiar la decisión. Es un botón: no navega.
import { HAY_COOKIES_DE_TERCEROS, reabrirAviso } from "./almacen-consentimiento";

export function ConfigurarCookies({ className }: { className: string }) {
  if (!HAY_COOKIES_DE_TERCEROS) return null;
  return (
    <li>
      <button type="button" onClick={reabrirAviso} className={className}>
        Configurar cookies
      </button>
    </li>
  );
}
