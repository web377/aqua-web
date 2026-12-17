"use client";

import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { registrarEvento } from "@/lib/analitica/eventos";
import { useCarrito } from "@/lib/carrito/useCarrito";
import {
  consultaDeRespuesta,
  siguienteAccion,
  type Consulta,
} from "@/lib/pagos/resultado";

// Solo se leen "pedido" y "c". Mercado Pago agrega a la URL de retorno otros
// datos (status, payment_id…): nunca deciden nada, el estado lo da el servidor.
const NUMERO_PEDIDO = /^AQ-\d{4}-\d{6}$/;
const CLAVE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Vista =
  | "verificando"
  | "aprobado"
  | "rechazado"
  | "no_completado"
  | "no_encontrado"
  | "rendido";

const botonPrincipal =
  "pulsable inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary";
const botonSecundario =
  "pulsable mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-md border border-primary bg-white px-5 font-semibold text-primary focus-visible:outline-primary";

export function ResultadoPago() {
  const params = useSearchParams();
  const pedido = (params.get("pedido") ?? "").trim().toUpperCase();
  const clave = (params.get("c") ?? "").trim();
  const valido = NUMERO_PEDIDO.test(pedido) && CLAVE.test(clave);

  const { vaciar } = useCarrito();
  const [consultada, setVista] = useState<Vista>("verificando");
  // Con parámetros inválidos no se consulta nada: se muestra directamente "no encontrado".
  const vista: Vista = valido ? consultada : "no_encontrado";
  // Segundos que faltan para la próxima revisión; null mientras se consulta.
  const [restante, setRestante] = useState<number | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const carritoVaciado = useRef(false);

  useEffect(() => {
    if (!valido) return;
    const inicio = Date.now();
    const controlador = new AbortController();
    let temporizador: ReturnType<typeof setInterval> | undefined;

    async function revisar() {
      setRestante(null);
      let consulta: Consulta;
      try {
        const respuesta = await fetch(
          `/api/pagos/estado?pedido=${encodeURIComponent(pedido)}&c=${encodeURIComponent(clave)}`,
          { cache: "no-store", signal: controlador.signal },
        );
        let cuerpo: unknown = null;
        try {
          cuerpo = await respuesta.json();
        } catch {
          // Sin cuerpo legible: cuenta como error de red.
        }
        consulta = consultaDeRespuesta(respuesta.status, cuerpo);
      } catch {
        if (controlador.signal.aborted) return;
        consulta = { tipo: "error_de_red" };
      }

      const siguiente = siguienteAccion(consulta, (Date.now() - inicio) / 1000);
      if (siguiente.accion === "final") {
        setVista(siguiente.estado);
        return;
      }
      if (siguiente.accion === "rendirse") {
        setVista("rendido");
        return;
      }
      // Verificando o error de red: se queda en el mismo estado y se cuenta hacia atrás.
      let faltan = siguiente.enSegundos;
      setRestante(faltan);
      temporizador = setInterval(() => {
        faltan -= 1;
        if (faltan > 0) {
          setRestante(faltan);
          return;
        }
        clearInterval(temporizador);
        void revisar();
      }, 1000);
    }

    void revisar();
    return () => {
      controlador.abort();
      clearInterval(temporizador);
    };
  }, [valido, pedido, clave]);

  // Con el pago aprobado, una sola vez: se vacía el carrito y se registra el
  // evento (sin datos del pedido ni del comprador; respeta el consentimiento).
  useEffect(() => {
    if (vista === "aprobado" && !carritoVaciado.current) {
      carritoVaciado.current = true;
      vaciar();
      registrarEvento("pago_aprobado", []);
    }
  }, [vista, vaciar]);

  // Al cambiar de estado el foco pasa al título.
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
  }, [vista]);

  const contenido = textos(vista, pedido);

  return (
    <section
      aria-labelledby="titulo-resultado-pago"
      className="aparecer mx-auto max-w-xl rounded-2xl border border-gray-line bg-white p-6 text-center shadow-suave sm:p-8"
    >
      <Icono vista={vista} />
      <h1
        id="titulo-resultado-pago"
        ref={titulo}
        tabIndex={-1}
        className="mt-4 text-2xl font-bold text-primary"
      >
        {contenido.titulo}
      </h1>
      <div aria-live="polite">
        {contenido.detalle && <p className="mt-1 text-lg tabular-nums">{contenido.detalle}</p>}
        <p className="mb-4 mt-2 text-gray-text">{contenido.mensaje}</p>
      </div>
      {vista === "verificando" && (
        // Fuera de la región en vivo: cambia cada segundo y no debe anunciarse.
        <p className="mb-4 text-sm tabular-nums text-gray-text">
          {restante === null ? "Revisando ahora…" : `Volvemos a revisar en ${restante} s`}
        </p>
      )}
      {contenido.boton && (
        <Link href={contenido.boton.href} className={botonPrincipal}>
          {contenido.boton.texto}
        </Link>
      )}
      {vista === "rendido" && (
        <Link href="/" className={botonSecundario}>
          Volver a la tienda
        </Link>
      )}
    </section>
  );
}

function textos(vista: Vista, pedido: string) {
  switch (vista) {
    case "aprobado":
      return {
        titulo: "¡Pago aprobado!",
        detalle: `Pedido ${pedido}`,
        mensaje: "Te enviamos la confirmación a tu correo.",
        boton: { texto: "Volver a la tienda", href: "/" },
      };
    case "rechazado":
      return {
        titulo: "Error en el pago",
        detalle: null,
        mensaje: "El pago fue rechazado. No se hizo ningún cobro.",
        boton: { texto: "Volver al carrito", href: "/carrito" },
      };
    case "no_completado":
      return {
        titulo: "El pago no se completó",
        detalle: null,
        mensaje: "El tiempo para pagar terminó o el pago se canceló. Tu carrito sigue guardado.",
        boton: { texto: "Volver al carrito", href: "/carrito" },
      };
    case "no_encontrado":
      return {
        titulo: "No encontramos este pago.",
        detalle: null,
        mensaje: "Revisa el enlace o vuelve a la tienda.",
        boton: { texto: "Volver a la tienda", href: "/" },
      };
    case "rendido":
      return {
        titulo: "Pago en verificación",
        detalle: null,
        mensaje: "Seguimos esperando la confirmación. Te avisaremos por correo apenas el banco responda.",
        boton: null,
      };
    default:
      return {
        titulo: "Pago en verificación",
        detalle: null,
        mensaje: "Estamos esperando la confirmación de la entidad bancaria. No cierres esta página.",
        boton: null,
      };
  }
}

function Icono({ vista }: { vista: Vista }) {
  const clase = "mx-auto size-16";
  if (vista === "aprobado") {
    return <CircleCheck aria-hidden="true" strokeWidth={1.5} className={`${clase} text-green-700`} />;
  }
  if (vista === "rechazado") {
    return <CircleX aria-hidden="true" strokeWidth={1.5} className={`${clase} text-brand-red`} />;
  }
  if (vista === "no_completado" || vista === "no_encontrado") {
    return <CircleAlert aria-hidden="true" strokeWidth={1.5} className={`${clase} text-amber-700`} />;
  }
  // Verificando o rendido: sin giro con movimiento reducido.
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`${clase} text-primary motion-safe:animate-spin`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="12" cy="12" r="9" opacity="0.3" />
      <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
    </svg>
  );
}
