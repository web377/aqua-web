"use client";

import { useState } from "react";
import { MAX_CANTIDAD } from "@/lib/carrito/carrito";

type Props = {
  id: string;
  /** Texto de la etiqueta del campo. */
  etiqueta: string;
  /** Si es true, la etiqueta solo la leen los lectores de pantalla. */
  ocultarEtiqueta?: boolean;
  valor: number;
  onChange: (cantidad: number) => void;
  /** Redondeo de botones y campo; la ficha del producto usa uno mayor. */
  redondeo?: string;
};

const boton =
  "inline-flex size-11 shrink-0 items-center justify-center border border-gray-muted bg-white text-xl font-semibold text-primary disabled:cursor-not-allowed disabled:text-gray-muted";

// Selector de 1 a 99 con botones − y +. Mientras se escribe, el texto puede
// estar vacío o a medias; solo se avisa un valor cuando es una cantidad válida.
export function SelectorCantidad({
  id,
  etiqueta,
  ocultarEtiqueta,
  valor,
  onChange,
  redondeo = "rounded-md",
}: Props) {
  const [texto, setTexto] = useState(String(valor));
  const [valorPrevio, setValorPrevio] = useState(valor);
  // Si el valor cambia desde fuera (otra pestaña, botones), el campo lo sigue.
  if (valor !== valorPrevio) {
    setValorPrevio(valor);
    setTexto(String(valor));
  }

  return (
    <div>
      <label
        htmlFor={id}
        className={ocultarEtiqueta ? "sr-only" : "mb-1 block text-sm font-semibold"}
      >
        {etiqueta}
      </label>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Disminuir cantidad"
          disabled={valor <= 1}
          onClick={() => onChange(valor - 1)}
          className={`${boton} ${redondeo}`}
        >
          <span aria-hidden="true">−</span>
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_CANTIDAD}
          step={1}
          value={texto}
          onChange={(evento) => {
            const limpio = evento.target.value.replace(/\D/g, "").slice(0, 3);
            setTexto(limpio);
            const numero = Number(limpio);
            if (limpio !== "" && numero >= 1 && numero <= MAX_CANTIDAD) {
              onChange(numero);
            }
          }}
          onBlur={() => setTexto(String(valor))}
          className={`h-11 w-16 ${redondeo} border border-gray-muted bg-white px-2 text-center text-base tabular-nums text-ink`}
        />
        <button
          type="button"
          aria-label="Aumentar cantidad"
          disabled={valor >= MAX_CANTIDAD}
          onClick={() => onChange(valor + 1)}
          className={`${boton} ${redondeo}`}
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  );
}
