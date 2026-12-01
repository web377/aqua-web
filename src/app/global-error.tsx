"use client";

import { useEffect } from "react";

// Reemplaza todo el documento cuando falla el layout raíz. No incluye los
// estilos globales, por eso los estilos van en línea (la CSP los permite).
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const accion = {
    display: "inline-flex",
    alignItems: "center",
    minHeight: "44px",
    padding: "0 20px",
    borderRadius: "6px",
    border: "1px solid #0A3871",
    fontSize: "16px",
    fontWeight: 600,
    textDecoration: "none",
    cursor: "pointer",
  } as const;

  return (
    <html lang="es-CO">
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, sans-serif",
          color: "#0F172A",
          background: "#FFFFFF",
        }}
      >
        <main
          id="contenido"
          style={{ maxWidth: "48rem", margin: "0 auto", padding: "4rem 1rem" }}
        >
          <h1 style={{ color: "#0A3871", fontSize: "1.875rem", margin: "0 0 1rem" }}>
            Algo salió mal
          </h1>
          <p style={{ color: "#475569", margin: "0 0 1.5rem" }}>
            No pudimos cargar esta página. Intenta de nuevo en unos segundos.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{ ...accion, background: "#0A3871", color: "#FFFFFF" }}
            >
              Intentar de nuevo
            </button>
            {/* Enlace normal (no next/link): el layout falló y conviene
                recargar todo el documento. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...accion, background: "#FFFFFF", color: "#0A3871" }}>
              Ir al inicio
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
