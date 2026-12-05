"use client";

import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { MapPin } from "lucide-react";
import ciudades from "../../../data/ciudades-ribi.json";
import { borrarDireccion, guardarDireccion } from "@/app/(tienda)/cuenta/acciones";
import { EntregaDomicilio } from "@/components/checkout/EntregaDomicilio";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import type { DireccionGuardada } from "@/lib/cuenta/datos";
import {
  MAXIMO_DIRECCIONES,
  ORDEN_CAMPOS_DIRECCION,
  puedeAgregarDireccion,
  validarDireccion,
  type CampoDireccionCuenta,
} from "@/lib/cuenta/validar";
import type { Punto } from "@/lib/domicilio/google-maps";
import {
  ciudadesDe,
  esVillavicencio,
  type CampoDireccion,
} from "@/lib/pedidos/validar-entrada";
import {
  Campo,
  botonPrimario,
  botonSecundario,
  claseControl,
  claseTarjeta,
  enfocarCampo,
} from "./campos";
import { DialogoConfirmacion } from "./DialogoConfirmacion";

const MENSAJES: Record<CampoDireccionCuenta, string> = {
  ubicacion: "Marca tu casa en el mapa.",
  departamentoId: "Selecciona el departamento.",
  ciudadId: "Selecciona la ciudad.",
  direccion: "Escribe la dirección completa, entre 5 y 200 caracteres.",
  indicaciones: "Las indicaciones pueden tener hasta 300 caracteres.",
};

const VACIA = { departamentoId: "", ciudadId: "", direccion: "", indicaciones: "" };

export function Direcciones({ direcciones }: { direcciones: DireccionGuardada[] }) {
  // null: formulario cerrado; "": dirección nueva; un id: editando esa.
  const [editando, setEditando] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const actual = direcciones.find((d) => d.id === editando);

  // Al borrar una dirección o cerrar el formulario, el botón que tenía el foco
  // desaparece: se deja en el contenedor para no volver al inicio de la página.
  const contenedor = useRef<HTMLDivElement>(null);
  const cantidad = useRef(direcciones.length);
  useEffect(() => {
    if (direcciones.length < cantidad.current) contenedor.current?.focus();
    cantidad.current = direcciones.length;
  }, [direcciones.length]);

  function abrir(id: string) {
    setAviso("");
    setEditando(id);
  }

  return (
    <div ref={contenedor} tabIndex={-1} className="space-y-4">
      <p aria-live="polite" className="font-semibold text-green-800">
        {aviso}
      </p>
      {direcciones.length === 0 && editando === null && (
        <EstadoVacio
          Icono={MapPin}
          mensaje="Todavía no tienes direcciones guardadas."
          detalle="Guarda una para elegirla al hacer tu pedido."
        >
          <button type="button" onClick={() => abrir("")} className={botonVacio}>
            Agregar dirección
          </button>
        </EstadoVacio>
      )}
      <ul className="space-y-3">
        {direcciones.map((d) => (
          <li key={d.id} className="rounded-2xl border border-gray-line bg-white p-4">
            <p className="break-words font-semibold">{d.direccion}</p>
            <p className="text-gray-text">
              {d.ciudad}, {d.departamento}
            </p>
            {d.indicaciones && <p className="break-words text-gray-text">{d.indicaciones}</p>}
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                aria-label={`Editar la dirección ${d.direccion}`}
                onClick={() => abrir(d.id)}
                className={botonSecundario}
              >
                Editar
              </button>
              <DialogoConfirmacion
                abrir="Borrar"
                nombreAccesible={`Borrar la dirección ${d.direccion}`}
                titulo="¿Borrar la dirección?"
                detalle={`${d.direccion}, ${d.ciudad}.`}
                confirmar="Sí, borrar"
                enviando="Borrando…"
                accion={async () => {
                  const datos = new FormData();
                  datos.set("id", d.id);
                  const r = await borrarDireccion(datos);
                  if (r.ok) {
                    setAviso("Dirección borrada.");
                    if (editando === d.id) setEditando(null);
                  }
                  return r;
                }}
              />
            </div>
          </li>
        ))}
      </ul>

      {editando !== null ? (
        <FormularioDireccion
          // key: al cambiar de dirección el formulario empieza con sus datos.
          key={editando}
          direccion={actual}
          alCerrar={(guardada) => {
            contenedor.current?.focus();
            setEditando(null);
            if (guardada) setAviso("Dirección guardada.");
          }}
        />
      ) : direcciones.length === 0 ? null : puedeAgregarDireccion(direcciones.length) ? (
        <button type="button" onClick={() => abrir("")} className={botonPrimario}>
          Agregar dirección
        </button>
      ) : (
        <p>Puedes guardar hasta {MAXIMO_DIRECCIONES} direcciones.</p>
      )}
    </div>
  );
}

function FormularioDireccion({
  direccion,
  alCerrar,
}: {
  direccion: DireccionGuardada | undefined;
  alCerrar: (guardada: boolean) => void;
}) {
  const [valores, setValores] = useState(
    direccion
      ? {
          departamentoId: direccion.departamentoId,
          ciudadId: direccion.ciudadId,
          direccion: direccion.direccion,
          indicaciones: direccion.indicaciones ?? "",
        }
      : VACIA,
  );
  const [errores, setErrores] = useState<Partial<Record<CampoDireccionCuenta, string>>>({});
  const [punto, setPunto] = useState<Punto | null>(direccion?.punto ?? null);
  // El pin que se marca a mano sobrevive a los cambios del texto.
  const [puntoManual, setPuntoManual] = useState(false);
  const [aviso, setAviso] = useState("");
  const [enviando, iniciar] = useTransition();
  useEffect(() => enfocarCampo("departamentoId"), []);

  function cambiar(campo: CampoDireccion, valor: string) {
    setValores((v) => ({
      ...v,
      [campo]: valor,
      // Al cambiar de departamento, la ciudad anterior ya no aplica.
      ...(campo === "departamentoId" ? { ciudadId: "" } : {}),
    }));
    // El punto es de esa ciudad y, si no se puso a mano, de ese texto.
    if (campo === "departamentoId" || campo === "ciudadId") {
      setPunto(null);
      setPuntoManual(false);
    } else if (campo === "direccion" && !puntoManual) {
      setPunto(null);
    }
    setErrores((e) => ({ ...e, [campo]: undefined }));
  }

  function ubicarEn(nuevo: Punto, origen: { manual: boolean; direccion?: string }) {
    const { manual, direccion: texto } = origen;
    setPunto(nuevo);
    setPuntoManual(manual);
    if (texto !== undefined) setValores((v) => ({ ...v, direccion: texto }));
    setErrores((e) => ({
      ...e,
      ubicacion: undefined,
      ...(texto === undefined ? {} : { direccion: undefined }),
    }));
  }

  function marcar(campos: string[]) {
    const conError = ORDEN_CAMPOS_DIRECCION.filter((c) => campos.includes(c));
    const nuevos: Partial<Record<CampoDireccionCuenta, string>> = {};
    for (const campo of conError) nuevos[campo] = MENSAJES[campo];
    setErrores(nuevos);
    setAviso("Revisa los campos marcados.");
    if (conError[0]) enfocarCampo(conError[0]);
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const r = validarDireccion({ ...valores, lat: punto?.lat, lng: punto?.lng });
    if ("errores" in r) return marcar(Object.keys(r.errores));
    setErrores({});
    setAviso("");
    const datos = new FormData();
    for (const [clave, valor] of Object.entries(valores)) datos.set(clave, valor);
    if (r.datos.punto) {
      // Va en el cuerpo de la petición, nunca en la URL.
      datos.set("lat", String(r.datos.punto.lat));
      datos.set("lng", String(r.datos.punto.lng));
    }
    if (direccion) datos.set("id", direccion.id);
    iniciar(async () => {
      try {
        const res = await guardarDireccion(datos);
        if (res.ok) alCerrar(true);
        else if (res.campos) marcar(res.campos);
        else setAviso(res.error ?? "");
      } catch (e) {
        unstable_rethrow(e);
        setAviso("No pudimos guardar el cambio. Intenta de nuevo.");
      }
    });
  }

  const opcionesCiudad = ciudadesDe(valores.departamentoId);
  const conMapa = esVillavicencio(valores.departamentoId, valores.ciudadId);

  return (
    <form method="post" onSubmit={enviar} noValidate className={claseTarjeta}>
      <h2 className="text-xl font-bold text-primary">
        {direccion ? "Editar dirección" : "Nueva dirección"}
      </h2>
      <Campo campo="departamentoId" etiqueta="Departamento" error={errores.departamentoId}>
        {(p) => (
          <select
            {...p}
            name="departamentoId"
            autoComplete="address-level1"
            value={valores.departamentoId}
            onChange={(e) => cambiar("departamentoId", e.target.value)}
            className={claseControl(errores.departamentoId)}
          >
            <option value="">Selecciona…</option>
            {ciudades.departamentos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
        )}
      </Campo>
      <Campo campo="ciudadId" etiqueta="Ciudad" error={errores.ciudadId}>
        {(p) => (
          <select
            {...p}
            name="ciudadId"
            autoComplete="address-level2"
            disabled={!valores.departamentoId}
            value={valores.ciudadId}
            onChange={(e) => cambiar("ciudadId", e.target.value)}
            className={claseControl(errores.ciudadId)}
          >
            <option value="">
              {valores.departamentoId ? "Selecciona…" : "Primero elige el departamento"}
            </option>
            {opcionesCiudad.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        )}
      </Campo>
      {conMapa ? (
        // El mismo campo con mapa del checkout, sin cotización.
        <EntregaDomicilio
          sinCiudad
          direccion={valores.direccion}
          punto={punto}
          puntoManual={puntoManual}
          cotizacion={{ estado: "sin_punto" }}
          subtotalCop={0}
          errorDireccion={errores.direccion}
          errorUbicacion={errores.ubicacion}
          claseCampo={claseControl(errores.direccion)}
          onEscribir={(texto) => cambiar("direccion", texto)}
          onPunto={ubicarEn}
          onReintentar={() => {}}
        />
      ) : (
        <Campo campo="direccion" etiqueta="Dirección" error={errores.direccion}>
          {(p) => (
            <input
              {...p}
              name="direccion"
              type="text"
              autoComplete="street-address"
              value={valores.direccion}
              onChange={(e) => cambiar("direccion", e.target.value)}
              className={claseControl(errores.direccion)}
            />
          )}
        </Campo>
      )}
      <Campo campo="indicaciones" etiqueta="Indicaciones (opcional)" error={errores.indicaciones}>
        {(p) => (
          <textarea
            {...p}
            name="indicaciones"
            rows={3}
            maxLength={300}
            value={valores.indicaciones}
            onChange={(e) => cambiar("indicaciones", e.target.value)}
            className={`${claseControl(errores.indicaciones)} py-2`}
          />
        )}
      </Campo>
      <p aria-live="polite" className="font-semibold text-brand-red">
        {aviso}
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={enviando} className={botonPrimario}>
          {enviando ? "Guardando…" : "Guardar dirección"}
        </button>
        <button
          type="button"
          disabled={enviando}
          onClick={() => alCerrar(false)}
          className={botonSecundario}
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
