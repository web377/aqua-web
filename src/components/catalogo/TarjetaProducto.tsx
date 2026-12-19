import type { CSSProperties } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { AgregarDesdeTarjeta } from "@/components/carrito/AgregarAlCarrito";
import { precioDesde } from "@/lib/catalogo/filtrar";
import type { Producto } from "@/lib/catalogo/tipos";
import { formatCOP } from "@/lib/format";
import type { EntradaRevelado } from "@/components/inicio/ActivarRevelado";
import { Etiquetas } from "@/components/ui/Etiquetas";
import { ImagenProducto } from "./ImagenProducto";

function plural(cantidad: number, singular: string, pluralTexto: string) {
  return `${cantidad} ${cantidad === 1 ? singular : pluralTexto}`;
}

// "3 presentaciones" o "7 aromas · 3 presentaciones". Solo se menciona lo que
// ofrece más de una opción; con una sola variante no se muestra nada.
function textoDeOpciones(producto: Producto): string | null {
  if (producto.variantes.length <= 1) return null;
  const aromas = new Set(
    producto.variantes.flatMap((v) => (v.aroma === null ? [] : [v.aroma])),
  ).size;
  const presentaciones = new Set(producto.variantes.map((v) => v.presentacion))
    .size;
  const partes: string[] = [];
  if (aromas > 1) partes.push(plural(aromas, "aroma", "aromas"));
  if (presentaciones > 1) {
    partes.push(plural(presentaciones, "presentación", "presentaciones"));
  }
  return partes.length > 0 ? partes.join(" · ") : null;
}

// Botón de agregar: círculo de 44 px abajo a la derecha, a la altura del precio.
// Va fuera de la foto para no taparla. Solo existe en productos de una sola
// presentación; con varias, toda la tarjeta lleva a la ficha para elegir.
const agregar =
  "pulsable inline-flex size-11 items-center justify-center rounded-full bg-primary text-white shadow-suave focus-visible:outline-primary";

type Props = {
  producto: Producto;
  /** Nivel del título según el contexto: h2 en el catálogo, h3 bajo un h2. */
  nivelTitulo?: "h2" | "h3";
  /** Estilo del inicio: esquinas más redondeadas, sombra suave y elevación al pasar el mouse. */
  destacada?: boolean;
  /** Para el <li> que envuelve la tarjeta (por ejemplo, la animación de entrada). */
  className?: string;
  style?: CSSProperties;
  /** Marca el <li> para que ActivarRevelado lo muestre al entrar en pantalla. */
  revelar?: boolean | EntradaRevelado;
};

export function TarjetaProducto({
  producto,
  nivelTitulo: Titulo = "h2",
  destacada = false,
  className,
  style,
  revelar = false,
}: Props) {
  const precio = precioDesde(producto);
  const opciones = textoDeOpciones(producto);
  const href = `/producto/${producto.slug}`;
  const vendibles = producto.variantes.filter((v) => v.precioCop !== null && v.disponible);
  // Con una sola variante se agrega desde aquí; con varias hay que elegir en la
  // ficha. Sin ninguna variante con precio y disponible no hay acción de compra.
  const unica = producto.variantes.length === 1 ? vendibles[0] : undefined;
  const agotado =
    producto.variantes.length > 0 && producto.variantes.every((v) => !v.disponible);

  return (
    <li
      className={className}
      style={style}
      data-revelar={revelar ? (revelar === true ? "" : revelar) : undefined}
    >
      {/* La elevación va en este contenedor para que la tarjeta y sus botones
          suban juntos. Los botones son hermanos del enlace, nunca hijos: un
          botón dentro de un enlace no es válido. */}
      <div className="tarjeta-producto group relative h-full transition-[translate] duration-200 motion-safe:hover:-translate-y-0.5">
      {/* Sombra teñida al pasar el mouse; al presionar se encoge un poco. */}
      <Link
        href={href}
        className={`relative flex h-full flex-col overflow-hidden border border-gray-line bg-white shadow-suave transition-[scale] duration-200 group-hover:border-primary group-hover:shadow-[0_16px_36px_-16px_rgb(10_56_113/0.35)] motion-safe:active:scale-[0.98] ${
          destacada ? "rounded-2xl" : "rounded-lg"
        }`}
      >
        <ImagenProducto
          lineaSlug={producto.linea.slug}
          foto={producto.imagenPath}
          alt=""
          tamanos="(min-width: 1280px) 304px, (min-width: 768px) 25vw, 50vw"
        />
        <Etiquetas
          nuevo={producto.nuevo}
          destacado={producto.destacado}
          className="absolute left-2 top-2"
        />
        <div className="flex flex-1 flex-col gap-1 p-3">
          <Titulo className="text-base font-semibold text-ink">
            {producto.nombre}
          </Titulo>
          <p className="text-sm text-gray-text">{producto.linea.nombre}</p>
          {opciones && <p className="text-sm text-gray-text">{opciones}</p>}
          {/* Con botón de agregar, el precio deja libre la esquina derecha. */}
          <p
            className={`mt-auto pt-2 text-base font-bold tabular-nums text-primary ${unica ? "pr-12" : ""}`}
          >
            {precio === null ? "Consultar precio" : `Desde ${formatCOP(precio)}`}
          </p>
          {agotado && (
            <p className="text-sm font-semibold text-brand-red">Agotado</p>
          )}
        </div>
      </Link>
      {unica && (
        <div className="absolute bottom-3 right-3 z-10">
          <AgregarDesdeTarjeta
            codigo={unica.codigo}
            nombre={producto.nombre}
            precioCop={unica.precioCop as number}
            className={agregar}
          >
            <ShoppingCart aria-hidden="true" className="size-5" />
          </AgregarDesdeTarjeta>
        </div>
      )}
      </div>
    </li>
  );
}
