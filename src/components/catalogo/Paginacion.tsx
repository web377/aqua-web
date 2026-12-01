import Link from "next/link";
import type { Orden } from "@/lib/catalogo/filtrar";

type Props = {
  pagina: number;
  totalPaginas: number;
  linea?: string;
  q?: string;
  orden: Orden;
};

// Enlace a /catalogo conservando los demás parámetros. Lo que está en su
// valor por defecto (orden por nombre, página 1) no se escribe en la URL.
function hrefPagina(
  { linea, q, orden }: Pick<Props, "linea" | "q" | "orden">,
  pagina: number,
): string {
  const params = new URLSearchParams();
  if (linea) params.set("linea", linea);
  if (q) params.set("q", q);
  if (orden !== "nombre") params.set("orden", orden);
  if (pagina > 1) params.set("pagina", String(pagina));
  const texto = params.toString();
  return texto ? `/catalogo?${texto}` : "/catalogo";
}

const enlace =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border px-3 font-semibold tabular-nums";

export function Paginacion({ pagina, totalPaginas, ...filtros }: Props) {
  if (totalPaginas <= 1) return null;
  const numeros = Array.from({ length: totalPaginas }, (_, i) => i + 1);

  return (
    <nav aria-label="Paginación" className="mt-8">
      <ul className="flex flex-wrap items-center justify-center gap-2">
        {pagina > 1 && (
          <li>
            <Link
              href={hrefPagina(filtros, pagina - 1)}
              className={`${enlace} border-gray-line text-primary hover:border-primary`}
            >
              Anterior
            </Link>
          </li>
        )}
        {numeros.map((numero) => (
          <li key={numero}>
            <Link
              href={hrefPagina(filtros, numero)}
              aria-current={numero === pagina ? "page" : undefined}
              aria-label={`Página ${numero}`}
              className={`${enlace} ${
                numero === pagina
                  ? "border-primary bg-primary text-white focus-visible:outline-primary"
                  : "border-gray-line text-primary hover:border-primary"
              }`}
            >
              {numero}
            </Link>
          </li>
        ))}
        {pagina < totalPaginas && (
          <li>
            <Link
              href={hrefPagina(filtros, pagina + 1)}
              className={`${enlace} border-gray-line text-primary hover:border-primary`}
            >
              Siguiente
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
