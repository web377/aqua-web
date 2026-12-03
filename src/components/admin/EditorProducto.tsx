"use client";

import { startTransition, useActionState, useState } from "react";
import {
  guardarProducto,
  type EstadoProducto,
} from "@/app/admin/(panel)/productos/acciones";
import { MAXIMO_DESCRIPCION } from "@/lib/admin/validar";

type Variante = { id: string; etiqueta: string; disponible: boolean };

const campo =
  "w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink";

export function EditorProducto({
  id,
  descripcion,
  publicado,
  variantes,
}: {
  id: string;
  descripcion: string;
  publicado: boolean;
  variantes: Variante[];
}) {
  const [estado, enviar, guardando] = useActionState<EstadoProducto, FormData>(
    guardarProducto,
    {},
  );
  const [texto, setTexto] = useState(descripcion);

  return (
    <form
      // Con onSubmit (y no action) React no restablece los campos al terminar.
      onSubmit={(evento) => {
        evento.preventDefault();
        const datos = new FormData(evento.currentTarget);
        startTransition(() => enviar(datos));
      }}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={id} />
      <div>
        <label htmlFor="descripcion" className="mb-1 block font-semibold">
          Descripción (texto plano)
        </label>
        <textarea
          id="descripcion"
          name="descripcion"
          rows={6}
          maxLength={MAXIMO_DESCRIPCION}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className={`${campo} py-2`}
        />
        <p className="text-right text-sm tabular-nums text-gray-text">
          {texto.length}/{MAXIMO_DESCRIPCION}
        </p>
      </div>

      <label className="inline-flex min-h-11 items-center gap-2 font-semibold">
        <input type="checkbox" name="publicado" defaultChecked={publicado} className="size-5" />
        Publicado en la tienda
      </label>

      <fieldset>
        <legend className="mb-2 font-semibold">Disponibilidad</legend>
        <div className="space-y-2">
          {variantes.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor={`variante-${v.id}`}>{v.etiqueta}</label>
              <select
                id={`variante-${v.id}`}
                name={`variante:${v.id}`}
                defaultValue={v.disponible ? "disponible" : "agotado"}
                className={`${campo} min-h-11 sm:w-44`}
              >
                <option value="disponible">Disponible</option>
                <option value="agotado">Agotado</option>
              </select>
            </div>
          ))}
        </div>
      </fieldset>

      <p aria-live="polite" className="font-semibold">
        {estado.error ? (
          <span className="text-brand-red">{estado.error}</span>
        ) : (
          <span className="text-green-800">{estado.mensaje}</span>
        )}
      </p>
      <button
        type="submit"
        disabled={guardando}
        className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary disabled:opacity-70"
      >
        {guardando ? "Guardando…" : "Guardar cambios"}
      </button>
    </form>
  );
}
