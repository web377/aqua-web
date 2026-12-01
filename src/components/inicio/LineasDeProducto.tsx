import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { contarPorLinea, nombresDeLinea } from "@/lib/catalogo/inicio";
import type { Linea, Producto } from "@/lib/catalogo/tipos";
import { iconoDeLinea } from "./iconos-linea";
import {
  bloqueEnlazado,
  contenedor,
  retraso,
  seccion,
  tituloSeccion,
} from "./estilos";

const SLUG_PRINCIPAL = "piscinas-y-accesorios";

// Mosaico asimétrico desde 1024 px: "Piscinas y accesorios" ocupa 2 columnas y
// 2 filas con fondo primary; las demás, una celda con fondo tintado. Con las 7
// líneas del catálogo, las dos últimas ocupan 2 columnas para cerrar la fila.
// En celular, una columna.
export function LineasDeProducto({
  lineas,
  productos,
}: {
  lineas: Linea[];
  productos: Producto[];
}) {
  if (lineas.length === 0) return null;
  const principal = lineas.find((l) => l.slug === SLUG_PRINCIPAL);
  const resto = lineas.filter((l) => l.slug !== SLUG_PRINCIPAL);
  const ordenadas = principal ? [principal, ...resto] : lineas;
  const cierraLaFila = principal !== undefined && ordenadas.length === 7;

  return (
    <section aria-labelledby="compra-por-linea" className={`${seccion} bg-neutral`}>
      <div className={contenedor}>
        <h2 id="compra-por-linea" className={`aparecer mb-6 ${tituloSeccion}`}>
          Compra por línea
        </h2>
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {ordenadas.map((linea, i) => {
            const esPrincipal = principal !== undefined && i === 0;
            const Icono = iconoDeLinea(linea.slug);
            const cantidad = contarPorLinea(productos, linea.slug);
            const nombres = nombresDeLinea(productos, linea.slug, 3);
            const ocupa2Columnas = cierraLaFila && i >= 5;
            const fondo = esPrincipal
              ? "bg-primary text-white"
              : i % 2 === 1
                ? "bg-primary/[0.08]"
                : "bg-secondary/[0.12]";
            return (
              <li
                key={linea.slug}
                className={`aparecer ${
                  esPrincipal
                    ? "md:col-span-2 lg:row-span-2"
                    : ocupa2Columnas
                      ? "lg:col-span-2"
                      : ""
                }`}
                style={retraso(i)}
              >
                <Link
                  href={`/catalogo?linea=${linea.slug}`}
                  className={`group flex h-full flex-col justify-between gap-8 rounded-2xl p-6 ${fondo} ${bloqueEnlazado} ${
                    esPrincipal
                      ? "min-h-56 focus-visible:outline-white lg:min-h-80 lg:p-8"
                      : "min-h-40"
                  }`}
                >
                  <span
                    className={`inline-flex size-12 items-center justify-center rounded-xl ${
                      esPrincipal ? "bg-white text-primary" : "bg-white text-primary"
                    }`}
                  >
                    <Icono aria-hidden="true" className="size-6" />
                  </span>
                  <span>
                    <span
                      className={`block font-bold tracking-tight ${
                        esPrincipal ? "text-3xl" : "text-xl text-primary"
                      }`}
                    >
                      {linea.nombre}
                    </span>
                    <span
                      className={`mt-1 block text-sm ${
                        esPrincipal ? "text-white" : "text-gray-text"
                      }`}
                    >
                      {cantidad} {cantidad === 1 ? "producto" : "productos"}
                    </span>
                    {nombres.length > 0 && (
                      <span
                        className={`mt-2 block text-sm ${
                          esPrincipal ? "text-white" : "text-ink"
                        }`}
                      >
                        {nombres.join(" · ")}
                      </span>
                    )}
                    <span
                      className={`mt-3 inline-flex items-center gap-1 text-sm font-semibold ${
                        esPrincipal ? "text-white" : "text-primary"
                      }`}
                    >
                      Ver línea
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
