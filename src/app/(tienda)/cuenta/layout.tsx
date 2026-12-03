import type { Metadata } from "next";
import Link from "next/link";
import { cerrarSesionCliente } from "./acciones";
import { botonSecundario } from "@/components/cuenta/campos";
import { requerirCliente } from "@/lib/cuenta/acceso";

export const metadata: Metadata = {
  title: "Mi cuenta",
  robots: { index: false, follow: false },
};

// Todo depende de la sesión: se renderiza en cada petición y puede bloquear
// mientras la comprueba.
export const instant = false;

const SECCIONES = [
  { href: "/cuenta", texto: "Mis pedidos" },
  { href: "/cuenta/datos", texto: "Mis datos" },
  { href: "/cuenta/direcciones", texto: "Direcciones" },
];

// El layout no se vuelve a ejecutar al navegar: cada página llama además a
// requerirCliente().
export default async function LayoutCuenta({ children }: { children: React.ReactNode }) {
  const usuario = await requerirCliente();

  return (
    <main id="contenido" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-gray-line pb-4">
        <p className="min-w-0 break-words text-gray-text">{usuario.email}</p>
        <form action={cerrarSesionCliente}>
          <button type="submit" className={botonSecundario}>
            Cerrar sesión
          </button>
        </form>
      </div>
      <nav aria-label="Mi cuenta" className="mb-6">
        <ul className="flex flex-wrap gap-x-5">
          {SECCIONES.map((s) => (
            <li key={s.href}>
              <Link
                href={s.href}
                prefetch={false}
                className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
              >
                {s.texto}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {children}
    </main>
  );
}
