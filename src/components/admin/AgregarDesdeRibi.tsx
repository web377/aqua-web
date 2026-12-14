"use client";

// Alta de una referencia de Ribi: primero se consulta el código y luego se elige
// si es un producto nuevo o una presentación de uno que ya existe.
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  agregarDesdeRibi,
  consultarReferencia,
  type EstadoAlta,
  type EstadoConsulta,
} from "@/app/admin/(panel)/productos/agregar/acciones";
import { reducir, TIPOS_DE_FOTO } from "@/components/admin/FotoProducto";
import {
  MAXIMO_CODIGO,
  MAXIMO_NOMBRE,
  MAXIMO_VARIANTE,
  type CampoAlta,
} from "@/lib/admin/agregar-ribi";
import { MAXIMO_DESCRIPCION } from "@/lib/admin/validar";
import { coincideBusqueda } from "@/lib/catalogo/filtrar";
import { formatCOP } from "@/lib/format";

type Producto = { id: string; nombre: string; linea: string };

const MAXIMO_RESULTADOS = 20;
const tarjeta = "rounded-2xl border border-gray-line bg-white p-5 shadow-suave";
const titulo = "acento mb-4 text-lg font-bold text-primary";
const campo = "min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink";
const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary disabled:opacity-70";
const enlace = "inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2";
const FALLO = "No pudimos completar la acción. Intenta de nuevo.";

export function AgregarDesdeRibi({
  lineas,
  productos,
}: {
  lineas: { id: string; nombre: string }[];
  productos: Producto[];
}) {
  const [codigo, setCodigo] = useState("");
  const [consulta, setConsulta] = useState<EstadoConsulta>({});
  const [alta, setAlta] = useState<EstadoAlta>({});
  const [destino, setDestino] = useState<"nuevo" | "existente" | "">("");
  const [busqueda, setBusqueda] = useState("");
  const [elegido, setElegido] = useState("");
  const [consultando, iniciarConsulta] = useTransition();
  const [guardando, iniciarAlta] = useTransition();
  const formulario = useRef<HTMLFormElement>(null);
  const entrada = useRef<HTMLInputElement>(null);

  const { referencia } = consulta;
  const errores = alta.errores ?? {};
  const yaExiste = consulta.yaExiste ?? alta.yaExiste;

  // Tras un envío con errores, el foco va al primer campo señalado.
  useEffect(() => {
    formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [alta]);

  const coinciden = productos.filter((p) => coincideBusqueda(p.nombre, [], busqueda));
  const mostrados = coinciden.slice(0, MAXIMO_RESULTADOS);
  // El elegido sigue visible aunque la búsqueda ya no lo incluya.
  const seleccionado = productos.find((p) => p.id === elegido);
  if (seleccionado && !mostrados.includes(seleccionado)) mostrados.unshift(seleccionado);

  function buscarCodigo() {
    const datos = new FormData();
    datos.set("codigo", codigo.trim());
    setConsulta({});
    setAlta({});
    iniciarConsulta(async () => {
      try {
        const resultado = await consultarReferencia(datos);
        setConsulta(resultado);
        if (resultado.error) entrada.current?.focus();
      } catch (error) {
        unstable_rethrow(error);
        setConsulta({ error: FALLO });
      }
    });
  }

  function guardar(form: HTMLFormElement) {
    if (!referencia) return;
    const datos = new FormData(form);
    datos.set("codigo", referencia.codigo);
    datos.set("producto", elegido);
    const archivo = datos.get("foto");
    setAlta({});
    iniciarAlta(async () => {
      try {
        if (archivo instanceof File && archivo.size > 0) {
          try {
            // El nombre no importa: el servidor lo ignora.
            datos.set("foto", await reducir(archivo), "foto");
          } catch {
            setAlta({
              errores: { foto: "No pudimos leer esa foto. Usa un archivo JPG, PNG o WebP." },
            });
            return;
          }
        }
        setAlta(await agregarDesdeRibi(datos));
      } catch (error) {
        unstable_rethrow(error);
        setAlta({ error: FALLO });
      }
    });
  }

  function reiniciar() {
    setCodigo("");
    setConsulta({});
    setAlta({});
    setDestino("");
    setBusqueda("");
    setElegido("");
  }

  const marcas = (nombre: CampoAlta) => ({
    "aria-invalid": errores[nombre] ? true : undefined,
    "aria-describedby": errores[nombre] ? `error-${nombre}` : undefined,
  });
  const error = (nombre: CampoAlta) =>
    errores[nombre] && (
      <p id={`error-${nombre}`} className="mt-1 font-semibold text-brand-red">
        {errores[nombre]}
      </p>
    );

  if (alta.creado) {
    return (
      <section className={tarjeta}>
        <p role="status" className="mb-3 font-semibold text-green-800">
          {alta.creado.mensaje}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href={`/admin/productos/${alta.creado.id}`} className={boton}>
            Ver el producto
          </Link>
          <button type="button" onClick={reiniciar} className={enlace}>
            Agregar otra referencia
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <section aria-labelledby="titulo-codigo" className={tarjeta}>
        <h2 id="titulo-codigo" className={titulo}>
          Referencia
        </h2>
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            buscarCodigo();
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <div className="w-full sm:w-72">
            <label htmlFor="codigo-ribi" className="mb-1 block font-semibold">
              Código en Ribi
            </label>
            <input
              ref={entrada}
              id="codigo-ribi"
              value={codigo}
              onChange={(e) => {
                setCodigo(e.target.value);
                setConsulta({});
                setAlta({});
              }}
              required
              maxLength={MAXIMO_CODIGO}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={consulta.error ? true : undefined}
              aria-describedby="resultado-codigo"
              className={campo}
            />
          </div>
          <button type="submit" disabled={consultando || guardando} className={boton}>
            {consultando ? "Consultando…" : "Consultar"}
          </button>
        </form>
        <div id="resultado-codigo" aria-live="polite" className="mt-3">
          {consulta.error && <p className="font-semibold text-brand-red">{consulta.error}</p>}
          {yaExiste && (
            <p className="font-semibold">
              Ese código ya está en la web.{" "}
              <Link href={`/admin/productos/${yaExiste.id}`} className={enlace}>
                Ver {yaExiste.nombre}
              </Link>
            </p>
          )}
          {referencia && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-neutral p-4 sm:grid-cols-4">
              <div className="col-span-2">
                <dt className="text-sm text-gray-text">Nombre en Ribi</dt>
                <dd className="break-words font-semibold">{referencia.nombre}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-text">Precio</dt>
                <dd className="font-semibold tabular-nums">{formatCOP(referencia.precio)}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-text">IVA</dt>
                <dd className="font-semibold tabular-nums">
                  {referencia.iva === null ? "No utilizable" : `${referencia.iva} %`}
                </dd>
              </div>
            </dl>
          )}
        </div>
      </section>

      {referencia && (
        <form
          // Otra referencia empieza con los campos vacíos.
          key={referencia.codigo}
          ref={formulario}
          noValidate
          // Con onSubmit (y no action) React no restablece los campos.
          onSubmit={(evento) => {
            evento.preventDefault();
            guardar(evento.currentTarget);
          }}
          className={`space-y-4 ${tarjeta}`}
        >
          <fieldset {...marcas("destino")}>
            <legend className={titulo}>¿Dónde se agrega?</legend>
            {(
              [
                ["nuevo", "Producto nuevo"],
                ["existente", "Presentación de un producto existente"],
              ] as const
            ).map(([valor, texto]) => (
              <label key={valor} className="flex min-h-11 items-center gap-3">
                <input
                  type="radio"
                  name="destino"
                  value={valor}
                  checked={destino === valor}
                  onChange={() => {
                    setDestino(valor);
                    setAlta({});
                  }}
                  className="size-5 accent-primary"
                />
                {texto}
              </label>
            ))}
            {error("destino")}
          </fieldset>

          {destino === "nuevo" && (
            <>
              <div>
                <label htmlFor="alta-linea" className="mb-1 block font-semibold">
                  Línea
                </label>
                <select id="alta-linea" name="linea" defaultValue="" className={campo} {...marcas("linea")}>
                  <option value="">Elige una línea</option>
                  {lineas.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nombre}
                    </option>
                  ))}
                </select>
                {error("linea")}
              </div>
              <div>
                <label htmlFor="alta-nombre" className="mb-1 block font-semibold">
                  Nombre en la web
                </label>
                <input
                  id="alta-nombre"
                  name="nombre"
                  maxLength={MAXIMO_NOMBRE}
                  autoComplete="off"
                  className={campo}
                  {...marcas("nombre")}
                />
                {error("nombre")}
              </div>
              <div>
                <label htmlFor="alta-descripcion" className="mb-1 block font-semibold">
                  Descripción (opcional, texto plano)
                </label>
                <textarea
                  id="alta-descripcion"
                  name="descripcion"
                  rows={4}
                  maxLength={MAXIMO_DESCRIPCION}
                  className="w-full rounded-md border border-gray-muted bg-white px-3 py-2 text-base text-ink"
                  {...marcas("descripcion")}
                />
                {error("descripcion")}
              </div>
              <div>
                <label htmlFor="alta-foto" className="mb-1 block font-semibold">
                  Foto (opcional)
                </label>
                <input
                  id="alta-foto"
                  name="foto"
                  type="file"
                  accept={TIPOS_DE_FOTO.join(",")}
                  className="block min-h-11 w-full text-base file:mr-3 file:min-h-11 file:rounded-md file:border file:border-primary file:bg-white file:px-4 file:font-semibold file:text-primary"
                  {...marcas("foto")}
                />
                {error("foto")}
              </div>
            </>
          )}

          {destino === "existente" && (
            <div>
              <label htmlFor="buscar-existente" className="mb-1 block font-semibold">
                Buscar producto
              </label>
              <input
                id="buscar-existente"
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                // Enter aquí no debe crear la presentación.
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                autoComplete="off"
                maxLength={100}
                className={campo}
              />
              <fieldset className="mt-3" {...marcas("producto")} tabIndex={-1}>
                <legend className="sr-only">Producto</legend>
                {mostrados.length === 0 ? (
                  <p className="text-gray-text">Ningún producto coincide.</p>
                ) : (
                  <ul className="divide-y divide-gray-line border-y border-gray-line">
                    {mostrados.map((p) => (
                      <li key={p.id}>
                        <label className="flex min-h-11 items-center gap-3 py-1">
                          <input
                            type="radio"
                            name="elegido"
                            checked={elegido === p.id}
                            onChange={() => setElegido(p.id)}
                            className="size-5 shrink-0 accent-primary"
                          />
                          <span className="min-w-0 break-words">
                            {p.nombre} <span className="text-sm text-gray-text">· {p.linea}</span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
                {coinciden.length > MAXIMO_RESULTADOS && (
                  <p className="mt-1 text-sm text-gray-text">
                    Se muestran {MAXIMO_RESULTADOS} de {coinciden.length}. Escribe para acotar.
                  </p>
                )}
              </fieldset>
              {error("producto")}
            </div>
          )}

          {destino && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="alta-presentacion" className="mb-1 block font-semibold">
                    Presentación
                  </label>
                  <input
                    id="alta-presentacion"
                    name="presentacion"
                    maxLength={MAXIMO_VARIANTE}
                    autoComplete="off"
                    className={campo}
                    {...marcas("presentacion")}
                  />
                  {error("presentacion")}
                </div>
                <div>
                  <label htmlFor="alta-aroma" className="mb-1 block font-semibold">
                    Aroma (opcional)
                  </label>
                  <input
                    id="alta-aroma"
                    name="aroma"
                    maxLength={MAXIMO_VARIANTE}
                    autoComplete="off"
                    className={campo}
                    {...marcas("aroma")}
                  />
                  {error("aroma")}
                </div>
              </div>
              <button type="submit" disabled={guardando} className={boton}>
                {guardando ? "Creando…" : "Crear"}
              </button>
            </>
          )}
          <p aria-live="polite" className="font-semibold text-brand-red">
            {alta.error}
          </p>
        </form>
      )}
    </div>
  );
}
