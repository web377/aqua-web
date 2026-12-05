// Documento legal. El texto sale de content/legal: aquí solo se presenta.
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

export function DocumentoLegal({ documento }: { documento: LegalDoc }) {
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
              </section>
            );
          })}
        </div>
      </article>
    </main>
  );
}
