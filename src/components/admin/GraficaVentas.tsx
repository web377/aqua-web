"use client";

// Barras de ventas por día en SVG propio. El detalle de cada día sale al pasar
// el mouse, tocar o moverse con las flechas; los lectores de pantalla usan la
// tabla oculta.
import { useState } from "react";

export type BarraDeVenta = {
  /** "4 dic" */
  dia: string;
  /** Total ya formateado. */
  total: string;
  /** Entre 0 y 1. */
  alto: number;
};

const ANCHO_BARRA = 10;
const ALTO = 100;

export function GraficaVentas({ barras, maximo }: { barras: BarraDeVenta[]; maximo: string }) {
  const [activa, setActiva] = useState<number | null>(null);
  const ancho = barras.length * ANCHO_BARRA;
  const barra = activa === null ? null : barras[activa];

  function alTeclear(evento: React.KeyboardEvent) {
    const ultima = barras.length - 1;
    const destino = {
      ArrowLeft: activa === null ? ultima : Math.max(0, activa - 1),
      ArrowRight: activa === null ? 0 : Math.min(ultima, activa + 1),
      Home: 0,
      End: ultima,
    }[evento.key];
    if (destino === undefined) {
      if (evento.key === "Escape") setActiva(null);
      return;
    }
    evento.preventDefault();
    setActiva(destino);
  }

  return (
    <>
      <p className="mb-1 text-xs tabular-nums text-gray-text">Máximo en un día: {maximo}</p>
      <div
        tabIndex={0}
        role="group"
        aria-label="Gráfica de ventas por día. Usa las flechas para recorrerla."
        onKeyDown={alTeclear}
        onBlur={() => setActiva(null)}
        onPointerLeave={() => setActiva(null)}
        className="relative rounded-md pt-14"
      >
        {barra && activa !== null && (
          <p
            role="status"
            className="pointer-events-none absolute top-0 rounded-md bg-primary px-3 py-1.5 text-center text-sm whitespace-nowrap text-white"
            // Se desplaza en la misma proporción que su posición para no
            // salirse por los bordes.
            style={{
              left: `${((activa + 0.5) / barras.length) * 100}%`,
              translate: `-${((activa + 0.5) / barras.length) * 100}%`,
            }}
          >
            <span className="block">{barra.dia}</span>
            <span className="block font-bold tabular-nums">{barra.total}</span>
          </p>
        )}
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${ancho} ${ALTO}`}
          preserveAspectRatio="none"
          className="h-44 w-full border-b border-gray-muted"
        >
          {barras.map((b, i) => (
            <g key={b.dia} onPointerEnter={() => setActiva(i)} onPointerDown={() => setActiva(i)}>
              {/* Franja completa: permite señalar los días sin ventas. */}
              <rect
                x={i * ANCHO_BARRA}
                y={0}
                width={ANCHO_BARRA}
                height={ALTO}
                className={activa === i ? "fill-primary/10" : "fill-transparent"}
              />
              <rect
                x={i * ANCHO_BARRA + 1.5}
                y={ALTO - b.alto * ALTO}
                width={ANCHO_BARRA - 3}
                height={b.alto * ALTO}
                className="fill-primary"
              />
            </g>
          ))}
        </svg>
      </div>
      <p aria-hidden="true" className="mt-1 flex justify-between text-xs text-gray-text">
        <span>{barras[0]?.dia}</span>
        <span>{barras[barras.length - 1]?.dia}</span>
      </p>

      <table className="sr-only">
        <caption>Ventas por día en los últimos 30 días</caption>
        <thead>
          <tr>
            <th scope="col">Día</th>
            <th scope="col">Ventas</th>
          </tr>
        </thead>
        <tbody>
          {barras.map((b) => (
            <tr key={b.dia}>
              <th scope="row">{b.dia}</th>
              <td>{b.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
