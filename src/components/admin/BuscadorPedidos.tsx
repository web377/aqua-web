"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { buscarPorDigitos } from "@/app/admin/(panel)/pedidos/acciones";
import {
  esBusquedaPorDigitos,
  interpretarBusqueda,
  urlLista,
  type Pestana,
} from "@/lib/admin/estado-pedido";
import type { ListaDePedidos } from "@/lib/admin/pedidos";
import { ListaPedidos } from "./ListaPedidos";

const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold";

// Un solo campo para número o documento. Un número "AQ-…" va a la URL; unos
// dígitos (pueden ser un documento) se buscan con una Server Action y los
// resultados solo viven en memoria. children es la lista normal de la pestaña.
export function BuscadorPedidos({
  pestana,
  qActual,
  children,
}: {
  pestana: Pestana;
  qActual: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState(qActual);
  const [resultado, setResultado] = useState<ListaDePedidos | null>(null);
  const [aviso, setAviso] = useState("");
  const [buscando, iniciar] = useTransition();

  // Con una función como action, sin JavaScript el formulario no se envía: el
  // documento nunca termina en la URL por un GET accidental.
  function buscar() {
    const busqueda = interpretarBusqueda(texto.trim());
    setAviso("");

    if (texto.trim() === "") {
      setResultado(null);
      router.push(urlLista({ pestana }));
    } else if (
      !busqueda ||
      (busqueda.tipo === "digitos" && !esBusquedaPorDigitos(busqueda.valor))
    ) {
      setResultado(null);
      setAviso(
        "Escribe el número de pedido completo (AQ-AAAA-NNNNNN) o de 5 a 15 dígitos.",
      );
    } else if (busqueda.tipo === "numero") {
      setResultado(null);
      router.push(urlLista({ pestana, q: busqueda.valor }));
    } else {
      const datos = new FormData();
      datos.set("pestana", pestana);
      datos.set("q", busqueda.valor);
      iniciar(async () => {
        try {
          const lista = await buscarPorDigitos(datos);
          setResultado(lista);
        } catch {
          setResultado(null);
          setAviso("No pudimos buscar. Intenta de nuevo.");
        }
      });
    }
  }

  function limpiar() {
    setTexto("");
    setResultado(null);
    setAviso("");
    if (qActual) router.push(urlLista({ pestana }));
  }

  return (
    <>
      <form action={buscar} role="search" className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <label htmlFor="buscar-pedido" className="mb-1 block text-sm font-semibold">
            Número de pedido o documento
          </label>
          <input
            id="buscar-pedido"
            type="search"
            autoComplete="off"
            spellCheck={false}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="min-h-11 w-full rounded-md border border-gray-muted bg-white px-3 text-base text-ink"
          />
        </div>
        <button
          type="submit"
          disabled={buscando}
          className={`${boton} bg-primary text-white focus-visible:outline-primary disabled:opacity-80`}
        >
          {buscando ? "Buscando…" : "Buscar"}
        </button>
        {(resultado || qActual) && (
          <button
            type="button"
            onClick={limpiar}
            className={`${boton} border border-primary bg-white text-primary`}
          >
            Limpiar
          </button>
        )}
      </form>

      <div aria-live="polite">
        {aviso && <p className="mb-4 font-semibold text-brand-red">{aviso}</p>}
        {resultado && (
          <p className="mb-3 text-sm text-gray-text">
            {resultado.total === 0
              ? "No encontramos pedidos con esos dígitos en esta pestaña."
              : resultado.total > resultado.filas.length
                ? `Se muestran los ${resultado.filas.length} más recientes de ${resultado.total} resultados.`
                : `${resultado.total} ${resultado.total === 1 ? "resultado" : "resultados"}.`}
          </p>
        )}
      </div>

      {resultado ? (
        <>
          {resultado.filas.length > 0 && <ListaPedidos filas={resultado.filas} />}
          {resultado.total === 0 && pestana !== "todos" && (
            <Link
              href={urlLista({ pestana: "todos" })}
              className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2"
            >
              Buscar en “Todos”
            </Link>
          )}
        </>
      ) : (
        children
      )}
    </>
  );
}
