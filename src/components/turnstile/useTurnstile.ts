"use client";

// Widget de Cloudflare Turnstile, compartido por el checkout y el ingreso al panel.
import { useCallback, useEffect, useRef, useState } from "react";

type OpcionesTurnstile = {
  sitekey: string;
  language: string;
  theme: "light";
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
};

declare global {
  interface Window {
    turnstile?: {
      render: (contenedor: HTMLElement, opciones: OpcionesTurnstile) => string;
      reset: (id?: string) => void;
      remove: (id: string) => void;
    };
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
let promesaScript: Promise<void> | null = null;

// El script se agrega una sola vez por página, aunque el formulario se monte
// varias veces (por ejemplo, en desarrollo con StrictMode).
function cargarTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  promesaScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      promesaScript = null;
      script.remove();
      reject(new Error("turnstile_no_cargo"));
    };
    document.head.appendChild(script);
  });
  return promesaScript;
}

export function useTurnstile() {
  const contenedor = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [token, setToken] = useState("");
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    if (!SITE_KEY) return;
    let activo = true;
    cargarTurnstile()
      .then(() => {
        if (!activo || !contenedor.current || !window.turnstile) return;
        widgetId.current = window.turnstile.render(contenedor.current, {
          sitekey: SITE_KEY,
          language: "es",
          theme: "light",
          callback: (t) => {
            setToken(t);
            setFallo(false);
          },
          // El token vence a los pocos minutos: se pide uno nuevo.
          "expired-callback": () => {
            setToken("");
            if (widgetId.current) window.turnstile?.reset(widgetId.current);
          },
          "error-callback": () => {
            setToken("");
            setFallo(true);
          },
        });
      })
      .catch(() => {
        if (activo) setFallo(true);
      });
    return () => {
      activo = false;
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
    };
  }, []);

  // Un token sirve una sola vez: quien lo usa lo reinicia después de cualquier
  // envío que falle.
  const reiniciar = useCallback(() => {
    setToken("");
    if (widgetId.current) window.turnstile?.reset(widgetId.current);
  }, []);

  return { contenedor, token, fallo: fallo || !SITE_KEY, reiniciar };
}
