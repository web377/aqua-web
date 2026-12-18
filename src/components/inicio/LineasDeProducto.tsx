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

// Clases completas para que Tailwind las detecte.
const OCUPA_COLUMNAS_LG = [
  "lg:col-span-1",
  "lg:col-span-1",
  "lg:col-span-2",
  "lg:col-span-3",
  "lg:col-span-4",
];

// El tamaño de cada tarjeta sigue la cantidad de productos: las líneas se
// ordenan de mayor a menor (Piscinas siempre primero). En 4 columnas (desde
// 1024 px) la principal ocupa 2×2, la 2.ª y la 3.ª por cantidad ocupan 2×1 y las
// demás una celda; con las 7 líneas reales son 12 celdas, 3 filas completas.
// Por debajo de 1024 px son 2 columnas y la principal ocupa el ancho completo.
export function LineasDeProducto({
  lineas,
  productos,
}: {
  lineas: Linea[];
  productos: Producto[];
}) {
  if (lineas.length === 0) return null;

  const conCantidad = lineas.map((linea) => ({
    linea,
    cantidad: contarPorLinea(productos, linea.slug),
  }));
  const principal = conCantidad.find((l) => l.linea.slug === SLUG_PRINCIPAL);
  const resto = conCantidad
    .filter((l) => l !== principal)
    .sort((a, b) => b.cantidad - a.cantidad);
  const ordenadas = principal ? [principal, ...resto] : resto;

  // Celdas en 4 columnas: 4 (principal) + 2 + 2 + una por cada otra línea. Si
  // no completan filas (por ejemplo, si cambia el número de líneas), la última
  // tarjeta se ensancha para cerrar la fila y no dejar huecos.
  const celdas = principal ? 4 + 2 + 2 + Math.max(ordenadas.length - 3, 0) : 0;
  const faltan = celdas > 0 ? (4 - (celdas % 4)) % 4 : 0;

  return (
    <section aria-labelledby="compra-por-linea" className={`${seccion} bg-linear-to-b from-secondary/15 to-primary/5`}>
      <div className={contenedor}>
        <h2 id="compra-por-linea" className={`mb-6 ${tituloSeccion}`} data-revelar="izquierda">
          Compra por línea
        </h2>
        <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {ordenadas.map(({ linea, cantidad }, i) => {
            const esPrincipal = principal !== undefined && i === 0;
            const esUltima = i === ordenadas.length - 1;
            const ancha = !esPrincipal && (i === 1 || i === 2); // 2×1 en 4 columnas
            const Icono = iconoDeLinea(linea.slug);
            const nombres = nombresDeLinea(
              productos,
              linea.slug,
              esPrincipal ? 5 : ancha ? 3 : 2,
            );
            const tinte = i % 2 === 1 ? "border border-white/70 bg-white/55" : "border border-white/70 bg-white/75";
            const extra =
              esUltima && !esPrincipal && faltan > 0
                ? OCUPA_COLUMNAS_LG[1 + faltan]
                : "";
            return (
              <li
                key={linea.slug}
                data-revelar={esPrincipal ? "izquierda" : (["derecha", "subir", "escala"] as const)[i % 3]}
                style={retraso(i)}
                className={
                  esPrincipal
                    ? "col-span-2 lg:row-span-2"
                    : ancha
                      ? "lg:col-span-2"
                      : extra
                }
              >
                <Link
                  href={`/catalogo?linea=${linea.slug}`}
                  className={`group relative flex h-full flex-col justify-between gap-6 overflow-hidden rounded-2xl p-4 motion-safe:active:scale-[0.98] md:p-6 ${bloqueEnlazado} ${
                    esPrincipal
                      ? "min-h-56 bg-primary text-white focus-visible:outline-white lg:min-h-80 lg:p-8"
                      : `min-h-36 md:min-h-40 ${tinte}`
                  }`}
                >
                  {esPrincipal && (
                    // Ícono enorme de adorno que llena la esquina de la tarjeta.
                    <Icono
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-8 -right-8 size-40 text-white/10 lg:size-72"
                    />
                  )}
                  <span className="relative inline-flex size-11 items-center justify-center rounded-xl bg-white text-primary md:size-12">
                    <Icono aria-hidden="true" className="size-5 md:size-6" />
                  </span>
                  <span className="relative block">
                    <span
                      className={`block font-bold tracking-tight ${
                        esPrincipal ? "text-2xl lg:text-3xl" : "text-base text-primary md:text-xl"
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
                    {nombres.length > 0 &&
                      (esPrincipal ? (
                        // Chips de texto: no son enlaces, la tarjeta ya lo es.
                        <span className="mt-4 flex flex-wrap gap-2">
                          {nombres.map((nombre) => (
                            <span
                              key={nombre}
                              className="rounded-full bg-white/10 px-3 py-1 text-sm"
                            >
                              {nombre}
                            </span>
                          ))}
                        </span>
                      ) : (
                        // Las tarjetas compactas (celular) no muestran la lista.
                        <span className="mt-2 hidden text-sm text-ink md:block">
                          {nombres.join(" · ")}
                        </span>
                      ))}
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
