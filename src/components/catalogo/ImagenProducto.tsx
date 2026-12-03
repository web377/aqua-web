import Image from "next/image";
import { shortNameOf } from "@content/lines";
import {
  ICONOS_LINEA,
  ICONO_POR_DEFECTO,
} from "@/components/inicio/iconos-linea";
import { urlFoto } from "@/lib/imagenes/url";

// Tinte inicial del degradado de cada línea. Las clases van completas para que
// Tailwind las detecte. Si la línea no está en el mapa, se usa el de secondary.
const TINTES: Record<string, string> = {
  "piscinas-y-accesorios": "from-secondary/15",
  "aseo-hogar-e-institucional": "from-secondary/15",
  "cuidado-personal": "from-secondary/15",
  "quimicos-y-materias-primas": "from-primary/10",
  "implementos-de-aseo": "from-primary/10",
  "cuidado-automotriz": "from-primary/10",
  "aromas-y-esencias": "from-brand-red/[0.07]",
};
const TINTE_POR_DEFECTO = "from-secondary/15";

// Recuadro 1:1 con la foto de Storage; sin foto, el ícono y el nombre corto de
// la línea del producto.
export function ImagenProducto({
  lineaSlug,
  foto,
  alt,
  tamanos,
  principal = false,
  className = "",
}: {
  lineaSlug: string;
  /** Ruta en Storage; null = sin foto. */
  foto: string | null;
  /** "" si el nombre del producto ya está al lado. */
  alt: string;
  /** Atributo sizes: ancho al que se ve en cada pantalla. */
  tamanos: string;
  /** Foto visible al cargar la página: no se difiere. */
  principal?: boolean;
  className?: string;
}) {
  const url = urlFoto(foto);
  if (url) {
    return (
      <div className={`relative aspect-square overflow-hidden bg-white ${className}`}>
        <Image
          src={url}
          alt={alt}
          fill
          sizes={tamanos}
          loading={principal ? "eager" : "lazy"}
          fetchPriority={principal ? "high" : "auto"}
          className="object-contain"
        />
      </div>
    );
  }

  // Se elige del mapa (no con una función) para que el ícono sea un componente
  // estable y no uno creado en cada render.
  const Icono = ICONOS_LINEA[lineaSlug] ?? ICONO_POR_DEFECTO;
  const nombre = shortNameOf(lineaSlug);
  return (
    <div
      role="img"
      aria-label={`Imagen de ${nombre} no disponible`}
      className={`relative flex aspect-square items-center justify-center bg-linear-to-br ${
        TINTES[lineaSlug] ?? TINTE_POR_DEFECTO
      } to-white ${className}`}
    >
      <span className="inline-flex size-20 items-center justify-center rounded-full bg-white shadow-suave">
        <Icono aria-hidden="true" className="size-10 text-primary" />
      </span>
      <span className="absolute inset-x-0 bottom-3 px-2 text-center text-xs font-semibold text-gray-text">
        {nombre}
      </span>
    </div>
  );
}
