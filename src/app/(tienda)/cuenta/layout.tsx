import type { Metadata } from "next";
import { Suspense } from "react";
import { NavCuenta } from "@/components/cuenta/NavCuenta";
import { Hueso } from "@/components/ui/Esqueleto";
import { requerirCliente } from "@/lib/cuenta/acceso";

export const metadata: Metadata = {
  title: "Mi cuenta",
  robots: { index: false, follow: false },
};

// Todo depende de la sesión: se renderiza en cada petición y puede bloquear
// mientras la comprueba.
export const instant = false;

// El layout no se vuelve a ejecutar al navegar: cada página llama además a
// requerirCliente().
export default async function LayoutCuenta({ children }: { children: React.ReactNode }) {
  const usuario = await requerirCliente();

  return (
    <main id="contenido" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <p className="text-sm font-semibold text-gray-text">Mi cuenta</p>
      <p className="mb-6 min-w-0 break-words text-ink">{usuario.email}</p>
      {/* En celular las tarjetas van arriba; desde 768 px, a la izquierda. */}
      <div className="grid gap-8 md:grid-cols-[15rem_minmax(0,1fr)] md:items-start lg:gap-12">
        {/* usePathname exige Suspense en rutas con parámetros. */}
        <Suspense fallback={<Hueso className="h-44 rounded-xl md:h-72" />}>
          <NavCuenta />
        </Suspense>
        <div className="min-w-0">{children}</div>
      </div>
    </main>
  );
}
