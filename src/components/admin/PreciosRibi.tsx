"use client";

import { useActionState, useState } from "react";
import {
  aplicarPrecios,
  resolverDesactivaciones,
  resolverRetenido,
  simularPrecios,
  type EstadoSincronizacion,
} from "@/app/admin/(panel)/precios/acciones";
import type {
  DesactivacionesRetenidas,
  PrecioRetenido,
  UltimaSincronizacion,
} from "@/lib/admin/precios";
import { formatCOP, formatFechaHora, formatVariacion } from "@/lib/format";
import { filtrarFilas, type FilaPrecio, type FilaVariante } from "@/lib/precios/detalle";

const tarjeta = "rounded-2xl border border-gray-line bg-white p-5 shadow-suave";
const titulo = "acento mb-4 text-lg font-bold text-primary";
const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-70";
const primario = `${boton} bg-primary text-white focus-visible:outline-primary`;
const secundario = `${boton} border border-primary bg-white text-primary`;

const MODOS = { simulacion: "Simulación", aplicacion: "Aplicación" };
const ESTADOS = { en_curso: "En curso", exitosa: "Exitosa", fallida: "Fallida" };

const precio = (valor: number | null) => (valor === null ? "Sin precio" : formatCOP(valor));

export function PreciosRibi({
  ultima,
  retenidos,
  desactivaciones,
}: {
  ultima: UltimaSincronizacion | null;
  retenidos: PrecioRetenido[];
  desactivaciones: DesactivacionesRetenidas;
}) {
  const [resuelto, resolver, resolviendo] = useActionState(resolverDesactivaciones, {});
  const [simulacion, simular, simulando] = useActionState(simularPrecios, {});
  const [aplicacion, aplicar, aplicando] = useActionState(aplicarPrecios, {});
  const [decidido, decidir, decidiendo] = useActionState(resolverRetenido, {});
  // Se muestra el resultado del último botón usado.
  const [usado, setUsado] = useState<"simular" | "aplicar" | null>(null);
  const resultado: EstadoSincronizacion =
    usado === "simular" ? simulacion : usado === "aplicar" ? aplicacion : {};
  const ocupado = simulando || aplicando;
  const [busqueda, setBusqueda] = useState("");
  const detalle = ocupado ? undefined : resultado.detalle;
  const visibles = filtrarFilas(retenidos, busqueda);

  return (
    <div className="space-y-6">
      <section aria-labelledby="titulo-ultima" className={tarjeta}>
        <h2 id="titulo-ultima" className={titulo}>
          Última sincronización
        </h2>
        {ultima ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 tabular-nums md:grid-cols-4">
            <Dato nombre="Inicio" valor={formatFechaHora(ultima.inicio)} />
            <Dato nombre="Fin" valor={ultima.fin ? formatFechaHora(ultima.fin) : "Sin terminar"} />
            <Dato nombre="Modo" valor={MODOS[ultima.modo]} />
            <Dato nombre="Estado" valor={ESTADOS[ultima.estado]} />
            <Dato
              nombre={ultima.modo === "simulacion" ? "Cambiarían" : "Actualizados"}
              valor={String(ultima.actualizados)}
            />
            <Dato nombre="Sin precio" valor={String(ultima.sin_precio)} />
            <Dato nombre="Retenidos" valor={String(ultima.retenidos)} />
            {ultima.codigo_error && <Dato nombre="Error" valor={ultima.codigo_error} />}
          </dl>
        ) : (
          <p className="text-gray-text">Todavía no has sincronizado los precios.</p>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <form action={simular} onSubmit={() => setUsado("simular")}>
            <button type="submit" disabled={ocupado} className={secundario}>
              {simulando ? "Simulando…" : "Simular"}
            </button>
          </form>
          <form action={aplicar} onSubmit={() => setUsado("aplicar")}>
            <button type="submit" disabled={ocupado} className={primario}>
              {aplicando ? "Aplicando…" : "Aplicar ahora"}
            </button>
          </form>
        </div>
        <p aria-live="polite" className="mt-3 font-semibold">
          {!ocupado && resultado.error && <span className="text-brand-red">{resultado.error}</span>}
          {!ocupado && resultado.mensaje && (
            <span className="text-green-800">{resultado.mensaje}</span>
          )}
        </p>
      </section>

      {(detalle || retenidos.length > 0 || desactivaciones.filas.length > 0) && (
        <div role="search">
          <label htmlFor="buscar-precio" className="mb-1 block font-semibold">
            Buscar por nombre o código
          </label>
          <input
            id="buscar-precio"
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            autoComplete="off"
            maxLength={100}
            className="min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink sm:w-96"
          />
        </div>
      )}

      {detalle && (
        <section aria-labelledby="titulo-cambios" className={tarjeta}>
          <h2 id="titulo-cambios" className={titulo}>
            {usado === "simular" ? "Cambios simulados" : "Cambios aplicados"}
          </h2>
          {detalle.cambios.length === 0 ? (
            <p className="text-gray-text">Los precios ya están iguales a los de Ribi.</p>
          ) : (
            <Lista titulo="Precios que cambian" filas={detalle.cambios} busqueda={busqueda} />
          )}
          <ListaVariantes
            titulo={usado === "simular" ? "Pasarían a inactivas" : "Pasan a inactivas"}
            filas={detalle.desactivan}
            busqueda={busqueda}
          />
          <ListaVariantes
            titulo={usado === "simular" ? "Volverían a estar activas" : "Vuelven a estar activas"}
            filas={detalle.reactivan}
            busqueda={busqueda}
          />
          <ListaVariantes
            titulo="Desactivaciones que se retienen (más del 10 % de las presentaciones)"
            filas={detalle.desactivacionesRetenidas}
            busqueda={busqueda}
          />
          <Lista
            titulo="Se retienen (cambio de más del 50 %)"
            filas={detalle.retenidos}
            busqueda={busqueda}
          />
          <Lista titulo="Sin precio en Ribi" filas={detalle.sinPrecio} busqueda={busqueda} />
          <Lista
            titulo="IVA no utilizable en Ribi (se conserva el de la web)"
            filas={detalle.sinIva}
            busqueda={busqueda}
          />
          <Codigos titulo="Códigos que no vinieron de Ribi" codigos={detalle.faltantes} />
          <Codigos
            titulo="Precio no válido en Ribi (con decimales o negativo)"
            codigos={detalle.invalidos}
          />
          <Codigos titulo="IVA que cambia" codigos={detalle.ivas} />
        </section>
      )}

      {/* La sección se queda tras decidir para que el aviso se alcance a leer. */}
      {(desactivaciones.filas.length > 0 || resuelto.mensaje || resuelto.error) && (
        <section aria-labelledby="titulo-desactivaciones" className={tarjeta}>
          <h2 id="titulo-desactivaciones" className={titulo}>
            Desactivaciones retenidas
          </h2>
          <p aria-live="polite" className="font-semibold">
            {resuelto.error && <span className="text-brand-red">{resuelto.error}</span>}
            {resuelto.mensaje && <span className="text-green-800">{resuelto.mensaje}</span>}
          </p>
          {desactivaciones.filas.length > 0 && (
            <>
              <p className="text-gray-text">
                Ribi las reporta inactivas o inexistentes. Eran más del 10 % de las presentaciones,
                así que siguen en la tienda hasta que decidas.
              </p>
              <ListaVariantes
                titulo="Presentaciones"
                filas={desactivaciones.filas}
                busqueda={busqueda}
              />
              <form action={resolver} className="mt-4 flex flex-wrap gap-3">
                <input type="hidden" name="vista" value={desactivaciones.vista} />
                <button
                  type="submit"
                  name="decision"
                  value="aplicar"
                  disabled={resolviendo}
                  className={primario}
                >
                  Aplicar
                </button>
                <button
                  type="submit"
                  name="decision"
                  value="descartar"
                  disabled={resolviendo}
                  className={secundario}
                >
                  Descartar
                </button>
              </form>
            </>
          )}
        </section>
      )}

      <section aria-labelledby="titulo-retenidos" className={tarjeta}>
        <h2 id="titulo-retenidos" className={titulo}>
          Precios retenidos
        </h2>
        <p aria-live="polite" className="font-semibold">
          {decidido.error && <span className="text-brand-red">{decidido.error}</span>}
          {decidido.mensaje && <span className="text-green-800">{decidido.mensaje}</span>}
        </p>
        {visibles.length === 0 ? (
          <p className="text-gray-text">
            {retenidos.length === 0
              ? "No hay precios por revisar."
              : "Ningún precio retenido coincide con la búsqueda."}
          </p>
        ) : (
          <ul className="divide-y divide-gray-line">
            {visibles.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{r.producto}</p>
                  <p className="text-sm text-gray-text">
                    {[r.detalle, `Código ${r.codigo}`].filter(Boolean).join(" · ")}
                  </p>
                  <p className="tabular-nums">
                    {precio(r.actual)} → <strong>{formatCOP(r.retenido)}</strong>
                    {r.variacion !== null && ` (${formatVariacion(r.variacion)})`}
                  </p>
                </div>
                <form action={decidir} className="flex gap-3">
                  <input type="hidden" name="variante" value={r.id} />
                  <input type="hidden" name="precio" value={r.retenido} />
                  <button
                    type="submit"
                    name="decision"
                    value="aprobar"
                    disabled={decidiendo}
                    className={primario}
                  >
                    Aprobar<span className="sr-only"> {r.producto} {r.detalle}</span>
                  </button>
                  <button
                    type="submit"
                    name="decision"
                    value="rechazar"
                    disabled={decidiendo}
                    className={secundario}
                  >
                    Rechazar<span className="sr-only"> {r.producto} {r.detalle}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <div>
      <dt className="text-sm text-gray-text">{nombre}</dt>
      <dd className="break-words font-semibold">{valor}</dd>
    </div>
  );
}

function Lista({
  titulo,
  filas,
  busqueda,
}: {
  titulo: string;
  filas: FilaPrecio[];
  busqueda: string;
}) {
  if (filas.length === 0) return null;
  const visibles = filtrarFilas(filas, busqueda);
  return (
    <>
      <h3 className="mb-2 mt-5 font-bold">
        {titulo} (
        {visibles.length === filas.length ? filas.length : `${visibles.length} de ${filas.length}`})
      </h3>
      {visibles.length === 0 ? (
        <p className="text-sm text-gray-text">Nada coincide con la búsqueda.</p>
      ) : (
        <ul className="divide-y divide-gray-line">
          {visibles.map((f) => (
            <li key={f.codigo} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
              <span className="min-w-0 break-words">
                <span className="block font-semibold">{f.producto}</span>
                <span className="block text-sm text-gray-text">
                  {[f.detalle, `Código ${f.codigo}`].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="text-right tabular-nums">
                <span className="block">
                  {precio(f.anterior)} → <strong>{precio(f.nuevo)}</strong>
                </span>
                <span className="block text-sm text-gray-text">
                  {f.variacion === null ? "Sin variación calculable" : formatVariacion(f.variacion)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ListaVariantes({
  titulo,
  filas,
  busqueda,
}: {
  titulo: string;
  filas: FilaVariante[];
  busqueda: string;
}) {
  if (filas.length === 0) return null;
  const visibles = filtrarFilas(filas, busqueda);
  return (
    <>
      <h3 className="mb-2 mt-5 font-bold">
        {titulo} (
        {visibles.length === filas.length ? filas.length : `${visibles.length} de ${filas.length}`})
      </h3>
      {visibles.length === 0 ? (
        <p className="text-sm text-gray-text">Nada coincide con la búsqueda.</p>
      ) : (
        <ul className="divide-y divide-gray-line">
          {visibles.map((f) => (
            <li key={f.codigo} className="break-words py-2">
              <span className="block font-semibold">{f.producto}</span>
              <span className="block text-sm text-gray-text">
                {[f.detalle, `Código ${f.codigo}`].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Codigos({ titulo, codigos }: { titulo: string; codigos: string[] }) {
  if (codigos.length === 0) return null;
  return (
    <>
      <h3 className="mb-2 mt-5 font-bold">
        {titulo} ({codigos.length})
      </h3>
      <p className="break-words text-sm">{codigos.join(", ")}</p>
    </>
  );
}
