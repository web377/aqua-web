"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { formatHoraBogota } from "@/lib/format";

// Vuelve a pedir al servidor los datos de la página actual sin recargarla ni
// perder el estado del navegador. No actualiza solo: lo decide quien lo pulsa.
export function BotonActualizar() {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [hora, setHora] = useState<string | null>(null);
  const estabaPendiente = useRef(false);

  // Al terminar la actualización se anota la hora, para que se vea que ocurrió.
  useEffect(() => {
    if (pendiente) {
      estabaPendiente.current = true;
    } else if (estabaPendiente.current) {
      estabaPendiente.current = false;
      setHora(formatHoraBogota(new Date()));
    }
  }, [pendiente]);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={pendiente}
        onClick={() => iniciar(() => router.refresh())}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-primary bg-white px-4 font-semibold text-primary focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-70"
      >
        <RefreshCw
          aria-hidden="true"
          className={`size-4 ${pendiente ? "motion-safe:animate-spin" : ""}`}
        />
        {pendiente ? "Actualizando…" : "Actualizar"}
      </button>
      {/* Siempre en el documento para que el lector de pantalla anuncie el cambio. */}
      <p aria-live="polite" className="text-sm text-gray-text">
        {hora && !pendiente ? `Actualizado a las ${hora}` : ""}
      </p>
    </div>
  );
}
