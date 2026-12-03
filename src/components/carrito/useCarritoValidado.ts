"use client";

import { useEffect, useState } from "react";
import { useCarrito } from "@/lib/carrito/useCarrito";
import type { RespuestaValidacion } from "@/lib/carrito/validar";

type Resultado = { clave: string; datos?: RespuestaValidacion; error?: true };

// La validación con el servidor, compartida por la página del carrito y el panel
// lateral. El navegador solo manda { codigo, cantidad }: todo lo que tiene
// precio sale de la respuesta de /api/carrito/validar.
export function useCarritoValidado(activo: boolean) {
  const carrito = useCarrito();
  const { lineas } = carrito;
  const [resultado, setResultado] = useState<Resultado | null>(null);
  // Sube con cada "Reintentar" para que el efecto vuelva a pedir los datos
  // aunque las líneas sean las mismas.
  const [intento, setIntento] = useState(0);
  const clave = JSON.stringify(lineas);

  // Cada vez que cambian las líneas se vuelve a validar con el servidor.
  useEffect(() => {
    if (!activo || lineas.length === 0) return;
    const controlador = new AbortController();
    fetch("/api/carrito/validar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lineas }),
      cache: "no-store",
      signal: controlador.signal,
    })
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error("validacion_fallida");
        return respuesta.json() as Promise<RespuestaValidacion>;
      })
      .then((datos) => setResultado({ clave: JSON.stringify(lineas), datos }))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setResultado({ clave: JSON.stringify(lineas), error: true });
      });
    return () => controlador.abort();
  }, [activo, lineas, intento]);

  const vigente = resultado?.clave === clave;
  const datos = resultado?.datos;
  const cantidadLocal = new Map(lineas.map((l) => [l.codigo, l.cantidad]));
  const filas = (datos?.lineas ?? []).filter((l) => cantidadLocal.has(l.codigo));
  const actualizando = !vigente;
  // Se continúa solo si todas las líneas están "ok" y los precios están al día.
  const hayLineasConProblema = filas.some((l) => l.estado !== "ok");

  return {
    ...carrito,
    datos,
    filas,
    cantidadLocal,
    actualizando,
    fallo: Boolean(resultado?.error) && vigente,
    hayLineasConProblema,
    puedeContinuar: filas.length > 0 && !hayLineasConProblema && !actualizando,
    reintentar: () => {
      setResultado(null);
      setIntento((n) => n + 1);
    },
  };
}
