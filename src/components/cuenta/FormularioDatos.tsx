"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { guardarDatos } from "@/app/(tienda)/cuenta/acciones";
import {
  ORDEN_CAMPOS_CLIENTE,
  validarDatosCliente,
  type CampoCliente,
  type DatosCliente,
} from "@/lib/cuenta/validar";
import { Campo, botonPrimario, claseControl, claseTarjeta, enfocarCampo } from "./campos";

const MENSAJES: Record<CampoCliente, string> = {
  tipoDocumento: "Selecciona el tipo de documento.",
  numeroDocumento:
    "Escribe solo números, entre 5 y 15 dígitos. El NIT va sin dígito de verificación.",
  nombre: "Escribe tu nombre completo, entre 3 y 120 caracteres.",
  telefono: "Escribe tu celular de 10 dígitos.",
};

export function FormularioDatos({ inicial }: { inicial: DatosCliente | null }) {
  // Controlado: lo escrito se conserva si algo falla.
  const [valores, setValores] = useState({
    tipoDocumento: inicial?.tipoDocumento ?? "CC",
    numeroDocumento: inicial?.numeroDocumento ?? "",
    nombre: inicial?.nombre ?? "",
    telefono: inicial?.telefono ?? "",
  });
  const [errores, setErrores] = useState<Partial<Record<CampoCliente, string>>>({});
  const [aviso, setAviso] = useState<{ texto: string; bien?: boolean }>({ texto: "" });
  const [enviando, iniciar] = useTransition();

  function cambiar(campo: CampoCliente, valor: string) {
    setValores((v) => ({ ...v, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
    setAviso({ texto: "" });
  }

  function marcar(campos: string[]) {
    const nuevos: Partial<Record<CampoCliente, string>> = {};
    const conError = ORDEN_CAMPOS_CLIENTE.filter((c) => campos.includes(c));
    for (const campo of conError) nuevos[campo] = MENSAJES[campo];
    setErrores(nuevos);
    setAviso({ texto: "Revisa los campos marcados." });
    if (conError[0]) enfocarCampo(conError[0]);
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const r = validarDatosCliente(valores);
    if ("errores" in r) return marcar(Object.keys(r.errores));
    setErrores({});
    setAviso({ texto: "" });
    const datos = new FormData();
    for (const [clave, valor] of Object.entries(r.datos)) datos.set(clave, valor);
    iniciar(async () => {
      try {
        const res = await guardarDatos(datos);
        if (res.ok) setAviso({ texto: "Datos guardados.", bien: true });
        else if (res.campos) marcar(res.campos);
        else setAviso({ texto: res.error ?? "" });
      } catch (e) {
        unstable_rethrow(e);
        setAviso({ texto: "No pudimos guardar el cambio. Intenta de nuevo." });
      }
    });
  }

  return (
    <form method="post" onSubmit={enviar} noValidate className={claseTarjeta}>
      <Campo campo="tipoDocumento" etiqueta="Tipo de documento" error={errores.tipoDocumento}>
        {(p) => (
          <select
            {...p}
            name="tipoDocumento"
            value={valores.tipoDocumento}
            onChange={(e) => cambiar("tipoDocumento", e.target.value)}
            className={claseControl(errores.tipoDocumento)}
          >
            <option value="CC">Cédula de ciudadanía</option>
            <option value="CE">Cédula de extranjería</option>
            <option value="NIT">NIT</option>
          </select>
        )}
      </Campo>
      <Campo campo="numeroDocumento" etiqueta="Número de documento" error={errores.numeroDocumento}>
        {(p) => (
          <input
            {...p}
            name="numeroDocumento"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={valores.numeroDocumento}
            onChange={(e) => cambiar("numeroDocumento", e.target.value)}
            className={claseControl(errores.numeroDocumento)}
          />
        )}
      </Campo>
      <Campo campo="nombre" etiqueta="Nombre completo" error={errores.nombre}>
        {(p) => (
          <input
            {...p}
            name="nombre"
            type="text"
            autoComplete="name"
            value={valores.nombre}
            onChange={(e) => cambiar("nombre", e.target.value)}
            className={claseControl(errores.nombre)}
          />
        )}
      </Campo>
      <Campo campo="telefono" etiqueta="Celular" ayuda="10 dígitos" error={errores.telefono}>
        {(p) => (
          <input
            {...p}
            name="telefono"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={valores.telefono}
            onChange={(e) => cambiar("telefono", e.target.value)}
            className={claseControl(errores.telefono)}
          />
        )}
      </Campo>
      <p
        aria-live="polite"
        className={`font-semibold ${aviso.bien ? "text-green-800" : "text-brand-red"}`}
      >
        {aviso.texto}
      </p>
      <button type="submit" disabled={enviando} className={botonPrimario}>
        {enviando ? "Guardando…" : "Guardar datos"}
      </button>
    </form>
  );
}
