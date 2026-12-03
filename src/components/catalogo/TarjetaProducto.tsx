import type { CSSProperties } from "react";
import Link from "next/link";
import { precioDesde } from "@/lib/catalogo/filtrar";
import type { Producto } from "@/lib/catalogo/tipos";
import { formatCOP } from "@/lib/format";
import { bloqueEnlazado } from "@/components/inicio/estilos";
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
  revelar?: boolean;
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
  const agotado =
    producto.variantes.length > 0 && producto.variantes.every((v) => !v.disponible);

  return (
    <li
      className={className}
      style={style}
      data-revelar={revelar ? "" : undefined}
    >
      {/* Un solo enlace por tarjeta: sin enlaces anidados. Elevación y sombra
          teñida al pasar el mouse; al presionar se encoge un poco. */}
      <Link
        href={`/producto/${producto.slug}`}
        className={`relative flex h-full flex-col overflow-hidden border border-gray-line bg-white hover:border-primary motion-safe:active:scale-[0.98] ${bloqueEnlazado} ${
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
          <p className="mt-auto pt-2 text-base font-bold tabular-nums text-primary">
            {precio === null ? "Consultar precio" : `Desde ${formatCOP(precio)}`}
          </p>
          {agotado && (
            <p className="text-sm font-semibold text-brand-red">Agotado</p>
          )}
        </div>
      </Link>
    </li>
  );
}
