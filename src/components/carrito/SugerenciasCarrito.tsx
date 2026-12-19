"use client";

// "Completa tu pedido": tira horizontal de productos dentro del carrito. Sale del
// índice del catálogo (el mismo del carrito vacío); si no carga, no se muestra.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ICONOS_LINEA, ICONO_POR_DEFECTO } from "@/components/inicio/iconos-linea";
import { Hueso } from "@/components/ui/Esqueleto";
import { elegirSugerencias } from "@/lib/carrito/sugerencias";
import { descargarIndice } from "@/lib/catalogo/descargar-indice";
import type { ProductoIndice } from "@/lib/catalogo/indice";
import { formatCOP } from "@/lib/format";
import { urlFoto } from "@/lib/imagenes/url";

// Tira horizontal: solo se mueve de lado (overflow-y-hidden) y el gesto no
// empuja el resto del panel (overscroll-x-contain).
const tira =
  "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 pb-2";

export function SugerenciasCarrito({
  slugsEnCarrito,
  faltaParaMinimo,
  onNavegar,
}: {
  slugsEnCarrito: string[];
  faltaParaMinimo: number;
  onNavegar: () => void;
}) {
  // null: cargando.
  const [indice, setIndice] = useState<ProductoIndice[] | null>(null);

  useEffect(() => {
    let vigente = true;
    descargarIndice().then(
      (datos) => {
        if (vigente) setIndice(datos);
      },
      () => {
        if (vigente) setIndice([]);
      },
    );
    return () => {
      vigente = false;
    };
  }, []);

  // La lista de slugs se compara por contenido: un arreglo nuevo con los mismos
  // productos no debe reordenar las sugerencias.
  const clave = slugsEnCarrito.join("|");
  const sugeridos = useMemo(
    () =>
      indice === null ? null : elegirSugerencias(indice, new Set(clave.split("|")), faltaParaMinimo),
    [indice, clave, faltaParaMinimo],
  );

  if (sugeridos !== null && sugeridos.length === 0) return null;

  return (
    <section aria-labelledby="titulo-sugerencias" aria-busy={sugeridos === null} className="border-t border-gray-line pb-2 pt-5">
      <h3 id="titulo-sugerencias" className="acento mb-3 font-bold text-primary">
        Completa tu pedido
      </h3>
      <ul className={tira}>
        {sugeridos === null
          ? [0, 1, 2].map((i) => (
              <li key={i} aria-hidden="true" className="w-36 shrink-0 space-y-2">
                <Hueso className="aspect-square" />
                <Hueso className="h-4 w-4/5" />
                <Hueso className="h-4 w-1/2" />
              </li>
            ))
          : sugeridos.map((p) => {
              const foto = urlFoto(p.foto);
              const Icono = ICONOS_LINEA[p.linea] ?? ICONO_POR_DEFECTO;
              return (
                <li key={p.slug} className="w-36 shrink-0 snap-start">
                  <Link
                    href={`/producto/${p.slug}`}
                    onClick={onNavegar}
                    prefetch={false}
                    className="pulsable group flex h-full flex-col overflow-hidden rounded-xl border border-gray-line bg-white transition-colors hover:border-primary focus-visible:outline-primary"
                  >
                    <span className="relative flex aspect-square items-center justify-center bg-white p-2">
                      {foto ? (
                        <Image
                          src={foto}
                          alt=""
                          fill
                          sizes="144px"
                          className="object-contain p-2"
                        />
                      ) : (
                        <Icono aria-hidden="true" strokeWidth={1.5} className="size-9 text-primary" />
                      )}
                    </span>
                    <span className="flex flex-1 flex-col justify-between gap-1 border-t border-gray-line p-2.5">
                      <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink group-hover:text-primary">
                        {p.nombre}
                      </span>
                      <span className="text-sm font-bold tabular-nums text-brand-red">
                        Desde {formatCOP(p.precioDesde as number)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
      </ul>
    </section>
  );
}
