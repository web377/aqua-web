import Link from "next/link";
import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import type { Producto } from "@/lib/catalogo/tipos";
import type { EntradaRevelado } from "./ActivarRevelado";
import { contenedor, retraso, seccion, tituloSeccion } from "./estilos";

type Props = {
  id: string;
  titulo: string;
  productos: Producto[];
  /** Si se indica, se muestra el enlace "Ver todos". */
  verTodosHref?: string;
  conFondo?: boolean;
  /** Entradas que se alternan entre las tarjetas al hacer scroll. */
  entradas?: EntradaRevelado[];
};

// Sin productos no se muestra nada. En celular es un carrusel horizontal con
// scroll-snap (la siguiente tarjeta se asoma); desde 1024 px, una grilla de 4.
// overflow-y-hidden: con overflow-x-auto el eje vertical también se vuelve
// desplazable y las tarjetas (con sus animaciones) se podían arrastrar hacia
// arriba y abajo. overscroll-x-contain evita que el gesto empuje la página.
export function SeccionProductos({
  id,
  titulo,
  productos,
  verTodosHref,
  conFondo,
  entradas = ["subir", "escala"],
}: Props) {
  if (productos.length === 0) return null;
  return (
    <section
      aria-labelledby={id}
      className={`${seccion} ${conFondo ? "bg-neutral" : "bg-white"}`}
    >
      <div className={contenedor}>
        <div
          data-revelar="izquierda"
          className="mb-6 flex flex-wrap items-end justify-between gap-x-4"
        >
          <h2 id={id} className={tituloSeccion}>
            {titulo}
          </h2>
          {verTodosHref && (
            <Link
              href={verTodosHref}
              className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
            >
              Ver todos
            </Link>
          )}
        </div>
        <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 pb-4 pt-2 md:scroll-px-6 md:-mx-6 md:px-6 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 lg:pb-0 lg:pt-0 [&>li]:w-[70%] [&>li]:shrink-0 [&>li]:snap-start md:[&>li]:w-[40%] lg:[&>li]:w-auto">
          {productos.map((producto, i) => (
            <TarjetaProducto
              key={producto.slug}
              producto={producto}
              nivelTitulo="h3"
              destacada
              revelar={entradas[i % entradas.length]}
              style={retraso(i)}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}
