"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { esRadicado, urlPqr, type PestanaPqr } from "@/lib/admin/estado-pqr";

const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold";

// Solo un radicado llega a la URL. Con una función como action, sin JavaScript
// el formulario no se envía: un dato personal escrito aquí nunca va por GET.
export function BuscadorPqr({
  pestana,
  qActual,
}: {
  pestana: PestanaPqr;
  qActual: string;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState(qActual);
  const [aviso, setAviso] = useState("");

  function buscar() {
    const q = texto.trim().toUpperCase();
    if (q && !esRadicado(q)) {
      setAviso("Escribe el radicado completo (PQR-AAAA-NNNNNN).");
      return;
    }
    setAviso("");
    router.push(urlPqr({ pestana, q }));
  }

  return (
    <div className="mb-4">
      <form action={buscar} role="search" className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <label htmlFor="buscar-pqr" className="mb-1 block text-sm font-semibold">
            Radicado
          </label>
          <input
            id="buscar-pqr"
            type="search"
            autoComplete="off"
            spellCheck={false}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink"
          />
        </div>
        <button type="submit" className={`${boton} bg-primary text-white focus-visible:outline-primary`}>
          Buscar
        </button>
        {qActual && (
          <button
            type="button"
            onClick={() => {
              setTexto("");
              router.push(urlPqr({ pestana }));
            }}
            className={`${boton} border border-primary bg-white text-primary`}
          >
            Limpiar
          </button>
        )}
      </form>
      <p aria-live="polite" className="mt-2 font-semibold text-brand-red">
        {aviso}
      </p>
    </div>
  );
}
