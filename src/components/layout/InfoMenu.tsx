"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { infoLinks } from "./nav-links";

// Desplegable "Información" de la barra de navegación (escritorio).
export function InfoMenu() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Cierra con clic o toque fuera del desplegable.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          buttonRef.current?.focus();
        }
      }}
      // Si el foco sale del desplegable con Tab, se cierra.
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/[0.08] focus-visible:bg-primary/[0.08]"
      >
        Información
        <ChevronDown
          aria-hidden="true"
          className={`size-4 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <ul
        id={panelId}
        hidden={!open}
        className="absolute right-0 top-full z-30 mt-1 w-56 rounded-md border border-gray-line bg-white py-1 shadow-lg"
      >
        {infoLinks.map((link) => (
          <li key={link.href}>
            {link.externo ? (
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-2 px-4 text-sm font-semibold text-primary hover:bg-neutral"
              >
                {link.label}
                <ExternalLink aria-hidden="true" className="size-4" />
                <span className="sr-only">(abre WhatsApp)</span>
              </a>
            ) : (
              <Link
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center px-4 text-sm font-semibold text-primary hover:bg-neutral"
              >
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
