"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowDown, ArrowUp, Star, X } from "lucide-react";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import {
  cambiarDestacados,
  type EstadoDestacados,
} from "@/app/admin/(panel)/destacados/acciones";

const botonIcono =
  "inline-flex size-11 items-center justify-center rounded-md border border-primary bg-white text-primary disabled:cursor-not-allowed disabled:border-gray-line disabled:text-gray-muted";

export function SeccionDestacados({
  id,
  titulo,
  maximoEnInicio,
  productos,
  disponibles,
}: {
  id: string;
  titulo: string;
  maximoEnInicio: number;
  productos: { id: string; nombre: string; publicado: boolean }[];
  disponibles: { id: string; nombre: string }[];
}) {
  const [estado, enviar, guardando] = useActionState<EstadoDestacados, FormData>(
    cambiarDestacados,
    {},
  );
  const idSelect = `agregar-${id}`;

  // Cada botón es su propio formulario con la operación en campos ocultos.
  const ocultos = (operacion: string, producto?: string) => (
    <>
      <input type="hidden" name="seccion" value={id} />
      <input type="hidden" name="operacion" value={operacion} />
      {producto && <input type="hidden" name="producto" value={producto} />}
    </>
  );

  const boton = (
    operacion: "subir" | "bajar" | "quitar",
    producto: { id: string; nombre: string },
    deshabilitado: boolean,
  ) => {
    const Icono = { subir: ArrowUp, bajar: ArrowDown, quitar: X }[operacion];
    const verbo = { subir: "Subir", bajar: "Bajar", quitar: "Quitar" }[operacion];
    return (
      <form action={enviar}>
        {ocultos(operacion, producto.id)}
        <button
          type="submit"
          aria-label={`${verbo} ${producto.nombre}`}
          title={verbo}
          disabled={guardando || deshabilitado}
          className={botonIcono}
        >
          <Icono aria-hidden="true" className="size-5" />
        </button>
      </form>
    );
  };

  return (
    <section
      aria-labelledby={`titulo-${id}`}
      data-revelar
      className="rounded-2xl border border-gray-line bg-white p-5 shadow-suave"
    >
      <h2 id={`titulo-${id}`} className="acento mb-1 text-lg font-bold text-primary">
        {titulo}
      </h2>
      <p className="mb-4 text-sm text-gray-text">
        En el inicio se ven los primeros {maximoEnInicio} publicados.
      </p>

      {productos.length === 0 ? (
        <EstadoVacio Icono={Star} mensaje="Esta sección está vacía. Elige qué productos mostrar.">
          <button
            type="button"
            onClick={() => document.getElementById(idSelect)?.focus()}
            className={botonVacio}
          >
            Elegir un producto
          </button>
        </EstadoVacio>
      ) : (
        <ol className="mb-4 divide-y divide-gray-line border-y border-gray-line">
          {productos.map((p, i) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="w-7 shrink-0 tabular-nums text-gray-text">{i + 1}.</span>
              <span className="min-w-40 flex-1">
                <Link
                  href={`/admin/productos/${p.id}`}
                  prefetch={false}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  {p.nombre}
                </Link>
                {!p.publicado && (
                  <span className="block text-sm font-semibold text-brand-red">
                    No publicado
                  </span>
                )}
              </span>
              <span className="ml-auto flex gap-1">
                {boton("subir", p, i === 0)}
                {boton("bajar", p, i === productos.length - 1)}
                {boton("quitar", p, false)}
              </span>
            </li>
          ))}
        </ol>
      )}

      <form action={enviar} className="flex flex-wrap items-end gap-3">
        {ocultos("agregar")}
        <div className="min-w-0 flex-1">
          <label htmlFor={idSelect} className="mb-1 block text-sm font-semibold">
            Agregar del catálogo
          </label>
          <select
            id={idSelect}
            name="producto"
            defaultValue=""
            className="min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink"
          >
            <option value="">Elige un producto…</option>
            {disponibles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={guardando}
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary disabled:opacity-70"
        >
          Agregar
        </button>
      </form>

      <p aria-live="polite" className="mt-3 font-semibold">
        {guardando ? (
          <span className="text-gray-text">Guardando…</span>
        ) : estado.error ? (
          <span className="text-brand-red">{estado.error}</span>
        ) : (
          <span className="text-green-800">{estado.mensaje}</span>
        )}
      </p>
    </section>
  );
}
