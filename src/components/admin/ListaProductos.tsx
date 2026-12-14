"use client";

// Tabla (desde 1024 px) o tarjetas, con interruptores y acciones masivas. El
// cambio se ve de inmediato (useOptimistic): al terminar la acción mandan otra
// vez los datos del servidor, así que si falló la pantalla vuelve sola.
import Image from "next/image";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Fragment, startTransition, useOptimistic, useState } from "react";
import { ChevronDown, ImageOff, Star } from "lucide-react";
import {
  accionMasiva,
  cambiarDisponibilidad,
  type ResultadoRapido,
} from "@/app/admin/(panel)/productos/acciones";
import { Interruptor } from "@/components/admin/Interruptor";
import { disponibilidad } from "@/lib/admin/filtros-productos";
import type { AccionMasiva } from "@/lib/admin/validar";

export type FilaProducto = {
  id: string;
  nombre: string;
  linea: string;
  foto: string | null;
  /** Precio ya formateado; null si ninguna presentación tiene. */
  precio: string | null;
  publicado: boolean;
  destacado: boolean;
  variantes: { id: string; etiqueta: string; disponible: boolean }[];
};

type Cambio =
  | { tipo: "masiva"; accion: AccionMasiva; ids: string[] }
  | { tipo: "variante"; variante: string; disponible: boolean };

function aplicar(filas: FilaProducto[], cambio: Cambio): FilaProducto[] {
  return filas.map((fila) => {
    if (cambio.tipo === "variante") {
      return {
        ...fila,
        variantes: fila.variantes.map((v) =>
          v.id === cambio.variante ? { ...v, disponible: cambio.disponible } : v,
        ),
      };
    }
    if (!cambio.ids.includes(fila.id)) return fila;
    if (cambio.accion === "publicar" || cambio.accion === "ocultar") {
      return { ...fila, publicado: cambio.accion === "publicar" };
    }
    const disponible = cambio.accion === "disponer";
    return { ...fila, variantes: fila.variantes.map((v) => ({ ...v, disponible })) };
  });
}

const MASIVAS: { accion: AccionMasiva; texto: string }[] = [
  { accion: "publicar", texto: "Publicar" },
  { accion: "ocultar", texto: "Ocultar" },
  { accion: "disponer", texto: "Marcar disponibles" },
  { accion: "agotar", texto: "Marcar agotadas" },
];

const CHIPS = {
  disponible: { texto: "Disponible", clases: "bg-green-100 text-green-800" },
  parcial: { texto: "Parcialmente agotado", clases: "bg-amber-100 text-amber-900" },
  agotado: { texto: "Agotado", clases: "bg-red-100 text-red-800" },
};
const chip = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold";

const casilla = "size-5 accent-primary";
const zonaCasilla = "inline-flex size-11 shrink-0 items-center justify-center";
const columna = "px-3 py-3 font-semibold text-gray-text";
const celda = "px-3 py-2";
const nombreEnlace =
  "inline-flex min-h-11 items-center font-semibold text-primary underline-offset-2 hover:underline";

export function ListaProductos({ filas }: { filas: FilaProducto[] }) {
  const [vistas, anticipar] = useOptimistic(filas, aplicar);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [abiertas, setAbiertas] = useState<string[]>([]);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);

  // Solo cuentan las filas que siguen a la vista.
  const seleccion = elegidos.filter((id) => vistas.some((f) => f.id === id));
  const todas = vistas.length > 0 && seleccion.length === vistas.length;

  function ejecutar(
    cambio: Cambio,
    accion: () => Promise<ResultadoRapido>,
    alTerminar?: () => void,
  ) {
    setAviso(null);
    startTransition(async () => {
      anticipar(cambio);
      try {
        const resultado = await accion();
        if (resultado.error) {
          setAviso({ texto: `${resultado.error} Se deshizo en la pantalla.`, error: true });
          return;
        }
        alTerminar?.();
      } catch (error) {
        // La redirección al ingreso (sesión vencida) no es un fallo.
        unstable_rethrow(error);
        setAviso({
          texto: "No pudimos guardar el cambio. Se deshizo en la pantalla.",
          error: true,
        });
      }
    });
  }

  function masiva(accion: AccionMasiva, ids: string[], alTerminar?: () => void) {
    const datos = new FormData();
    datos.set("accion", accion);
    for (const id of ids) datos.append("id", id);
    ejecutar({ tipo: "masiva", accion, ids }, () => accionMasiva(datos), alTerminar);
  }

  function variante(producto: string, id: string, disponible: boolean) {
    const datos = new FormData();
    datos.set("producto", producto);
    datos.set("variante", id);
    datos.set("disponible", disponible ? "1" : "0");
    ejecutar({ tipo: "variante", variante: id, disponible }, () =>
      cambiarDisponibilidad(datos),
    );
  }

  const alternar = (lista: string[], id: string) =>
    lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];

  // Piezas comunes a la tabla y a las tarjetas.
  const seleccionar = (f: FilaProducto) => (
    <label className={zonaCasilla}>
      <input
        type="checkbox"
        checked={seleccion.includes(f.id)}
        onChange={() => setElegidos((l) => alternar(l, f.id))}
        className={casilla}
      />
      <span className="sr-only">Seleccionar {f.nombre}</span>
    </label>
  );

  const miniatura = (f: FilaProducto) => (
    <span className="relative inline-flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-line bg-white">
      {f.foto ? (
        <Image src={f.foto} alt="" fill sizes="56px" className="object-contain" />
      ) : (
        <ImageOff aria-hidden="true" className="size-6 text-gray-muted" />
      )}
    </span>
  );

  const etiquetas = (f: FilaProducto) => {
    const estado = disponibilidad(f.variantes);
    return (
      <span className="flex flex-wrap gap-1.5">
        {estado && <span className={`${chip} ${CHIPS[estado].clases}`}>{CHIPS[estado].texto}</span>}
        {/* Azul y con estrella: el rojo del panel es solo para problemas. */}
        {f.destacado && (
          <span className={`${chip} gap-1 bg-primary text-white`}>
            <Star aria-hidden="true" className="size-3 fill-current" />
            Destacado
          </span>
        )}
        {!f.foto && <span className={`${chip} border border-gray-muted text-gray-text`}>Sin foto</span>}
        {!f.publicado && <span className={`${chip} bg-gray-line text-ink`}>Oculto</span>}
      </span>
    );
  };

  const publicado = (f: FilaProducto) => (
    <Interruptor
      activo={f.publicado}
      nombre={`Publicado: ${f.nombre}`}
      textoActivo="Publicado"
      textoInactivo="Oculto"
      onCambiar={(valor) => masiva(valor ? "publicar" : "ocultar", [f.id])}
    />
  );

  const desplegar = (f: FilaProducto, prefijo: string) => {
    const abierta = abiertas.includes(f.id);
    const n = f.variantes.length;
    return (
      <button
        type="button"
        aria-expanded={abierta}
        aria-controls={abierta ? `${prefijo}-${f.id}` : undefined}
        onClick={() => setAbiertas((l) => alternar(l, f.id))}
        className="inline-flex min-h-11 items-center gap-1 rounded-md font-semibold tabular-nums text-primary"
      >
        {n} {n === 1 ? "presentación" : "presentaciones"}
        <span className="sr-only"> de {f.nombre}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 motion-safe:transition-transform ${abierta ? "rotate-180" : ""}`}
        />
      </button>
    );
  };

  const presentaciones = (f: FilaProducto) => (
    <ul className="aparecer divide-y divide-gray-line">
      {f.variantes.map((v) => (
        <li key={v.id} className="flex flex-wrap items-center justify-between gap-x-4 py-1">
          <span className="min-w-0 break-words">{v.etiqueta}</span>
          <Interruptor
            activo={v.disponible}
            nombre={`Disponible: ${f.nombre}, ${v.etiqueta}`}
            textoActivo="Disponible"
            textoInactivo="Agotado"
            onCambiar={(valor) => variante(f.id, v.id, valor)}
          />
        </li>
      ))}
    </ul>
  );

  const seleccionarTodas = (
    <label className={zonaCasilla}>
      <input
        type="checkbox"
        checked={todas}
        // Estado intermedio: hay algunas marcadas, no todas.
        ref={(e) => {
          if (e) e.indeterminate = !todas && seleccion.length > 0;
        }}
        onChange={() => setElegidos(todas ? [] : vistas.map((f) => f.id))}
        className={casilla}
      />
      <span className="sr-only">Seleccionar todos los de esta página</span>
    </label>
  );

  return (
    <>
      <p
        role="alert"
        className={
          aviso?.error
            ? "aparecer mb-3 rounded-lg border border-brand-red bg-white px-4 py-3 font-semibold text-brand-red"
            : "sr-only"
        }
      >
        {aviso?.error ? aviso.texto : ""}
      </p>
      <p role="status" className="sr-only">
        {aviso && !aviso.error ? aviso.texto : ""}
      </p>

      <div className="hidden overflow-x-auto rounded-2xl border border-gray-line bg-white shadow-suave lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-line">
            <tr>
              <th scope="col" className="w-11 pl-2">{seleccionarTodas}</th>
              <th scope="col" className={columna}>Producto</th>
              <th scope="col" className={columna}>Línea</th>
              <th scope="col" className={`${columna} text-right`}>Precio desde</th>
              <th scope="col" className={columna}>Presentaciones</th>
              <th scope="col" className={columna}>Estado</th>
              <th scope="col" className={columna}>En la tienda</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-line">
            {vistas.map((f) => (
              <Fragment key={f.id}>
                <tr className={seleccion.includes(f.id) ? "bg-primary/[0.05]" : "hover:bg-neutral"}>
                  <td className="pl-2">{seleccionar(f)}</td>
                  <td className={celda}>
                    <span className="flex items-center gap-3">
                      {miniatura(f)}
                      <Link href={`/admin/productos/${f.id}`} prefetch={false} className={nombreEnlace}>
                        {f.nombre}
                      </Link>
                    </span>
                  </td>
                  <td className={celda}>{f.linea}</td>
                  <td className={`${celda} whitespace-nowrap text-right font-semibold tabular-nums`}>
                    {f.precio ?? "Sin precio"}
                  </td>
                  <td className={`${celda} whitespace-nowrap`}>{desplegar(f, "fila")}</td>
                  <td className={celda}>{etiquetas(f)}</td>
                  <td className={celda}>{publicado(f)}</td>
                </tr>
                {abiertas.includes(f.id) && (
                  <tr id={`fila-${f.id}`} className="bg-neutral">
                    <td />
                    <td colSpan={6} className="px-3 py-2">
                      <div className="max-w-xl">{presentaciones(f)}</div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="lg:hidden">
        <p className="mb-2 flex items-center gap-1 text-sm font-semibold">
          {seleccionarTodas}
          <span aria-hidden="true">Seleccionar todos</span>
        </p>
        <ul className="space-y-3">
          {vistas.map((f) => (
            <li
              key={f.id}
              className={`rounded-2xl border bg-white p-3 shadow-suave ${
                seleccion.includes(f.id) ? "border-primary" : "border-gray-line"
              }`}
            >
              <div className="flex items-start gap-2">
                {seleccionar(f)}
                {miniatura(f)}
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/productos/${f.id}`} prefetch={false} className={nombreEnlace}>
                    {f.nombre}
                  </Link>
                  <p className="text-sm text-gray-text">{f.linea}</p>
                  <p className="text-sm font-semibold tabular-nums">
                    {f.precio ? `Desde ${f.precio}` : "Sin precio"}
                  </p>
                </div>
              </div>
              <div className="my-2">{etiquetas(f)}</div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-gray-line pt-1 text-sm">
                {publicado(f)}
                {desplegar(f, "tarjeta")}
              </div>
              {abiertas.includes(f.id) && (
                <div id={`tarjeta-${f.id}`} className="border-t border-gray-line text-sm">
                  {presentaciones(f)}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      {seleccion.length > 0 && (
        <div
          role="region"
          aria-label="Acciones masivas"
          className="aparecer sticky bottom-3 z-20 mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-primary p-3 text-white shadow-suave"
        >
          <p className="mr-auto px-1 font-semibold tabular-nums">
            {seleccion.length} {seleccion.length === 1 ? "seleccionado" : "seleccionados"}
          </p>
          {MASIVAS.map(({ accion, texto }) => (
            <button
              key={accion}
              type="button"
              onClick={() =>
                masiva(accion, seleccion, () => {
                  setElegidos([]);
                  setAviso({ texto: "¡Listo! Cambios aplicados a la selección.", error: false });
                })
              }
              className="inline-flex min-h-11 items-center rounded-md bg-white px-3 text-sm font-semibold text-primary focus-visible:outline-white"
            >
              {texto}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setElegidos([])}
            className="inline-flex min-h-11 items-center px-2 text-sm font-semibold underline underline-offset-2 focus-visible:outline-white"
          >
            Quitar selección
          </button>
        </div>
      )}
    </>
  );
}
