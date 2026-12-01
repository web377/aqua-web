"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import { getSnapshot } from "@/lib/carrito/almacen";
import { useCarrito } from "@/lib/carrito/useCarrito";
import { SelectorCantidad } from "./SelectorCantidad";

const SEGUNDOS_AVISO = 6;

type Aviso = { id: number; agregado: boolean };

function cantidadEnCarrito(codigo: string): number {
  return getSnapshot().find((l) => l.codigo === codigo)?.cantidad ?? 0;
}

// Recibe solo el código de la variante: el servidor valida precio y
// disponibilidad cuando se muestra el carrito.
export function AgregarAlCarrito({ codigo }: { codigo: string }) {
  const idCampo = useId();
  const { agregar } = useCarrito();
  const [cantidad, setCantidad] = useState(1);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  // El aviso desaparece a los 6 segundos; cada nuevo aviso reinicia la cuenta.
  const avisoId = aviso?.id;
  useEffect(() => {
    if (avisoId === undefined) return;
    const temporizador = setTimeout(() => setAviso(null), SEGUNDOS_AVISO * 1000);
    return () => clearTimeout(temporizador);
  }, [avisoId]);

  function alAgregar() {
    const antes = cantidadEnCarrito(codigo);
    agregar(codigo, cantidad);
    // Si la cantidad no cambió, se alcanzó un tope (99 unidades o 50 líneas).
    setAviso({ id: Date.now(), agregado: cantidadEnCarrito(codigo) !== antes });
  }

  return (
    <div className="flex flex-col gap-3">
      <SelectorCantidad
        id={idCampo}
        etiqueta="Cantidad"
        valor={cantidad}
        onChange={setCantidad}
      />
      <div>
        <button
          type="button"
          onClick={alAgregar}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-5 py-2 font-semibold text-white focus-visible:outline-primary sm:w-auto"
        >
          Agregar al carrito
        </button>
        <noscript>
          <p className="mt-2 text-sm text-gray-text">
            Activa JavaScript para usar el carrito o escríbenos por WhatsApp.
          </p>
        </noscript>
      </div>
      {/* La región existe siempre para que los lectores de pantalla anuncien
          el contenido cuando aparece. */}
      <div aria-live="polite">
        {aviso && (
          <div className="flex items-center gap-3 rounded-md border border-primary bg-neutral px-3 py-2">
            <p className="flex-1 text-sm">
              {aviso.agregado
                ? "Agregado al carrito"
                : "No se pudo agregar: se alcanzó el límite del carrito."}{" "}
              <Link
                href="/carrito"
                className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
              >
                Ver carrito
              </Link>
            </p>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => setAviso(null)}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-primary"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
