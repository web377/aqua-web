"use client";

import Image from "next/image";
import { useState } from "react";
import { Package } from "lucide-react";
import { urlProductos, type FiltrosAdmin } from "@/lib/admin/filtros-productos";
import { coincideBusqueda } from "@/lib/catalogo/filtrar";
import { CampoSugerencias } from "./CampoSugerencias";

const MAXIMO_SUGERENCIAS = 6;

export type ProductoSugerible = {
  id: string;
  nombre: string;
  codigos: string[];
  foto: string | null;
  /** Precio ya formateado; null si ninguna presentación tiene. */
  precio: string | null;
};

// Campo "Nombre o código" del formulario GET de productos: sugiere mientras se
// escribe, filtrando en el navegador. Elegir una sugerencia abre el producto.
export function BuscadorProductos({
  productos,
  filtros,
}: {
  productos: ProductoSugerible[];
  filtros: FiltrosAdmin;
}) {
  const [texto, setTexto] = useState(filtros.q);
  const consulta = texto.trim();
  const encontrados = consulta
    ? productos
        .filter((p) => coincideBusqueda(p.nombre, p.codigos, consulta))
        .slice(0, MAXIMO_SUGERENCIAS)
    : [];

  return (
    <CampoSugerencias
      id="buscar-producto"
      name="q"
      maxLength={100}
      value={texto}
      onCambio={setTexto}
      etiquetaLista="Productos sugeridos"
      mensaje={`No encontramos productos con «${consulta}»`}
      verTodos={{
        href: urlProductos({ ...filtros, q: consulta, pagina: 1 }),
        texto: "Ver todos los resultados",
      }}
      opciones={encontrados.map((p) => ({
        clave: p.id,
        href: `/admin/productos/${p.id}`,
        titulo: p.nombre,
        detalle: p.precio ? `desde ${p.precio}` : "Sin precio",
        imagen: p.foto ? (
          <Image
            src={p.foto}
            alt=""
            width={44}
            height={44}
            className="size-11 shrink-0 rounded-md bg-white object-contain"
          />
        ) : (
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-md bg-primary/10">
            <Package aria-hidden="true" className="size-5 text-primary" />
          </span>
        ),
      }))}
    />
  );
}
