"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { SearchX } from "lucide-react";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import { buscarPorDigitos, numerosRecientes } from "@/app/admin/(panel)/pedidos/acciones";
import {
  esBusquedaPorDigitos,
  MAXIMO_SUGERENCIAS,
  interpretarBusqueda,
  sugerirNumeros,
  urlLista,
  type Pestana,
} from "@/lib/admin/estado-pedido";
import type { ListaDePedidos, NumeroReciente } from "@/lib/admin/pedidos";
import { CampoSugerencias, type Sugerencia } from "./CampoSugerencias";
import { ListaPedidos } from "./ListaPedidos";

// Espera a que se deje de escribir antes de consultar un documento.
const PAUSA_DOCUMENTO_MS = 400;

const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold";

// Un solo campo para número o documento. Un número "AQ-…" va a la URL; un
// documento se busca con una Server Action en todos los pedidos (no solo en la
// pestaña) y los resultados solo viven en memoria. children es la lista normal.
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
  // Sugerencias: números recientes (se piden al entrar al campo) y pedidos del
  // documento escrito completo. Solo viven en memoria.
  const [numeros, setNumeros] = useState<NumeroReciente[] | null>(null);
  const [porDocumento, setPorDocumento] = useState<{
    documento: string;
    lista: ListaDePedidos;
  } | null>(null);
  const [falloSugerencias, setFalloSugerencias] = useState(false);
  const pidiendoNumeros = useRef(false);

  const consulta = texto.trim();
  const documento = esBusquedaPorDigitos(consulta) ? consulta : "";
  const delDocumento =
    documento && porDocumento?.documento === documento ? porDocumento.lista.filas : null;

  useEffect(() => {
    if (!documento) return;
    let vigente = true;
    const espera = setTimeout(() => {
      const datos = new FormData();
      datos.set("q", documento);
      buscarPorDigitos(datos).then(
        (lista) => vigente && setPorDocumento({ documento, lista }),
        () => vigente && setFalloSugerencias(true),
      );
    }, PAUSA_DOCUMENTO_MS);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [documento]);

  function cargarNumeros() {
    if (numeros || pidiendoNumeros.current) return;
    pidiendoNumeros.current = true;
    setFalloSugerencias(false);
    numerosRecientes()
      .then(setNumeros, () => setFalloSugerencias(true))
      .finally(() => (pidiendoNumeros.current = false));
  }

  const opciones: Sugerencia[] = [
    ...(delDocumento ?? []).map((p) => ({
      clave: p.numero,
      href: `/admin/pedidos/${p.numero}`,
      titulo: p.numero,
      detalle: `${p.nombre} · ${p.fecha} · ${p.total}`,
    })),
    ...sugerirNumeros(numeros ?? [], consulta)
      .filter((p) => !delDocumento?.some((d) => d.numero === p.numero))
      .map((p) => ({
        clave: p.numero,
        href: `/admin/pedidos/${p.numero}`,
        titulo: p.numero,
        detalle: `${p.fecha} · ${p.total}`,
      })),
  ].slice(0, MAXIMO_SUGERENCIAS);

  let mensajeSugerencias = "";
  if (opciones.length === 0) {
    if (falloSugerencias) {
      mensajeSugerencias = "No pudimos cargar las sugerencias. Presiona Enter para buscar.";
    } else if (!numeros || (documento && !delDocumento)) {
      mensajeSugerencias = "Buscando sugerencias…";
    } else {
      mensajeSugerencias = "Sin sugerencias. Escribe el número de pedido o el documento completo.";
    }
  }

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
        "Escribe el número de pedido completo (AQ-AAAA-NNNNNN) o un documento de 5 a 15 dígitos.",
      );
    } else if (busqueda.tipo === "numero") {
      setResultado(null);
      router.push(urlLista({ pestana, q: busqueda.valor }));
    } else {
      const datos = new FormData();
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
          <CampoSugerencias
            id="buscar-pedido"
            value={texto}
            onCambio={(valor) => {
              setTexto(valor);
              setFalloSugerencias(false);
              cargarNumeros();
            }}
            onEntrar={cargarNumeros}
            opciones={opciones}
            mensaje={mensajeSugerencias}
            etiquetaLista="Pedidos sugeridos"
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
          // Sin resultados, el mensaje visible es el del estado vacío.
          <p className={resultado.total === 0 ? "sr-only" : "mb-3 text-sm text-gray-text"}>
            {resultado.total === 0
              ? "No encontramos pedidos con ese documento."
              : `${resultado.total} ${resultado.total === 1 ? "resultado" : "resultados"} en todos los pedidos (máximo 25, los más recientes).`}
          </p>
        )}
      </div>

      {resultado ? (
        resultado.filas.length > 0 ? (
          <ListaPedidos filas={resultado.filas} />
        ) : (
          <EstadoVacio Icono={SearchX} mensaje="No encontramos pedidos con ese documento.">
            <button type="button" onClick={limpiar} className={botonVacio}>
              Limpiar la búsqueda
            </button>
          </EstadoVacio>
        )
      ) : (
        children
      )}
    </>
  );
}
