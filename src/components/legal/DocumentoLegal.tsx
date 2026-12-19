// Documento legal. El texto sale de content/legal: aquí solo se presenta.
import Image from "next/image";
import Link from "next/link";
import type { BloqueLegal, LegalDoc } from "@content/legal/types";
import { contenedor } from "@/components/inicio/estilos";
import { formatDate } from "@/lib/format";

function Bloque({ bloque }: { bloque: BloqueLegal }) {
  if (bloque.tipo === "lista") {
    return (
      <ul className="mb-4 list-disc space-y-2 pl-5">
        {bloque.elementos.map((elemento) => (
          <li key={elemento}>{elemento}</li>
        ))}
      </ul>
    );
  }
  return (
    <p className="mb-4 whitespace-pre-line">
      {bloque.destacado && <strong>{bloque.destacado}</strong>}
      {bloque.texto}
    </p>
  );
}

// El margen de desplazamiento evita que el encabezado fijo tape el título.
const ancla = "scroll-mt-24";

/**
 * Imagen de apoyo al final de una sección. Va aparte del texto legal (que vive en
 * content/legal y se compara con su fuente), así que agregarla no cambia la versión.
 */
export type ImagenSeccion = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export function DocumentoLegal({
  documento,
  imagenes = {},
}: {
  documento: LegalDoc;
  /** Imágenes por id de sección. */
  imagenes?: Record<string, ImagenSeccion>;
}) {
  return (
    <main id="contenido" className="flex-1">
      <article className={`${contenedor} py-8 md:py-12`}>
        <div className="max-w-3xl">
          <h1 className="mb-6 text-3xl font-bold tracking-tight text-primary md:text-4xl">
            {documento.title}
          </h1>
          {documento.intro.map((bloque, i) => (
            <Bloque key={i} bloque={bloque} />
          ))}

          <p className="mt-8 text-sm text-gray-text">
            Vigente desde el{" "}
            {formatDate(`${documento.effectiveDate}T12:00:00-05:00`, "larga")} · versión{" "}
            {documento.version}
          </p>
          <nav aria-label="Índice" className="mb-8 mt-2 rounded-2xl border border-gray-line bg-neutral p-4">
            <ul>
              {documento.sections.map((s) => (
                <li key={s.id} className={s.nivel === 3 ? "pl-5" : ""}>
                  <Link
                    href={`#${s.id}`}
                    className="inline-flex min-h-11 items-center text-primary underline underline-offset-2 hover:no-underline"
                  >
                    {s.titulo}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {documento.sections.map((s) => {
            const Titulo = s.nivel === 2 ? "h2" : "h3";
            return (
              <section key={s.id} id={s.id} className={ancla}>
                <Titulo
                  className={`mb-3 font-bold text-primary ${
                    s.nivel === 2 ? "mt-8 text-2xl" : "mt-6 text-xl"
                  }`}
                >
                  {s.titulo}
                </Titulo>
                {s.bloques.map((bloque, i) => (
                  <Bloque key={i} bloque={bloque} />
                ))}
                {imagenes[s.id] && (
                  // Ancho limitado: los banners son verticales (formato historia).
                  <Image
                    src={imagenes[s.id].src}
                    alt={imagenes[s.id].alt}
                    width={imagenes[s.id].width}
                    height={imagenes[s.id].height}
                    sizes="(min-width: 640px) 360px, 100vw"
                    className="mb-6 h-auto w-full max-w-[360px] rounded-2xl border border-gray-line"
                  />
                )}
              </section>
            );
          })}
        </div>
      </article>
    </main>
  );
}
