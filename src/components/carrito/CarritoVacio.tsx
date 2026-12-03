"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { ICONOS_LINEA, ICONO_POR_DEFECTO } from "@/components/inicio/iconos-linea";
import { Hueso } from "@/components/ui/Esqueleto";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import { descargarIndice } from "@/lib/catalogo/descargar-indice";
import type { ProductoIndice } from "@/lib/catalogo/indice";
import { formatCOP } from "@/lib/format";
import { urlFoto } from "@/lib/imagenes/url";

const MAXIMO_SUGERIDOS = 4;

// Carrito vacío con hasta 4 productos destacados. Si no hay destacados o no se
// pueden cargar, esa parte no se muestra.
export function CarritoVacio({
  refMensaje,
  onNavegar,
}: {
  refMensaje?: React.Ref<HTMLParagraphElement>;
  onNavegar?: () => void;
}) {
  // null: cargando.
  const [sugeridos, setSugeridos] = useState<ProductoIndice[] | null>(null);

  useEffect(() => {
    let vigente = true;
    descargarIndice().then(
      (indice) => {
        if (vigente) {
          setSugeridos(indice.filter((p) => p.destacado).slice(0, MAXIMO_SUGERIDOS));
        }
      },
      () => {
        if (vigente) setSugeridos([]);
      },
    );
    return () => {
      vigente = false;
    };
  }, []);

  return (
    <div>
      <EstadoVacio Icono={ShoppingCart} mensaje="Tu carrito está vacío." refMensaje={refMensaje}>
        <Link href="/catalogo" onClick={onNavegar} className={botonVacio}>
          Ver productos
        </Link>
      </EstadoVacio>

      {(sugeridos === null || sugeridos.length > 0) && (
        <div className="mx-auto max-w-xl" aria-busy={sugeridos === null}>
          <p className="acento mb-3 font-bold text-primary">Productos destacados</p>
          <ul className="grid grid-cols-2 gap-3">
            {sugeridos === null
              ? [0, 1, 2, 3].map((i) => (
                  <li key={i} aria-hidden="true" className="space-y-2">
                    <Hueso className="aspect-square" />
                    <Hueso className="h-4 w-4/5" />
                    <Hueso className="h-4 w-1/2" />
                  </li>
                ))
              : sugeridos.map((p) => {
                  const foto = urlFoto(p.foto);
                  const Icono = ICONOS_LINEA[p.linea] ?? ICONO_POR_DEFECTO;
                  return (
                    <li key={p.slug}>
                      <Link
                        href={`/producto/${p.slug}`}
                        onClick={onNavegar}
                        prefetch={false}
                        className="pulsable flex h-full flex-col overflow-hidden rounded-lg border border-gray-line bg-white hover:border-primary"
                      >
                        <span className="relative flex aspect-square items-center justify-center bg-white">
                          {foto ? (
                            <Image
                              src={foto}
                              alt=""
                              fill
                              sizes="(min-width: 640px) 200px, 45vw"
                              className="object-contain"
                            />
                          ) : (
                            <Icono aria-hidden="true" strokeWidth={1.5} className="size-10 text-primary" />
                          )}
                        </span>
                        <span className="block p-2">
                          <span className="block text-sm font-semibold text-ink">{p.nombre}</span>
                          <span className="block text-sm font-bold tabular-nums text-brand-red">
                            {p.precioDesde === null
                              ? "Consultar precio"
                              : `Desde ${formatCOP(p.precioDesde)}`}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
          </ul>
        </div>
      )}
    </div>
  );
}
