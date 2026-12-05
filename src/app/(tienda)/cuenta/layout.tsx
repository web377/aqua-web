import type { Metadata } from "next";
import { Suspense } from "react";
import { AvisoAdmin } from "@/components/cuenta/AvisoAdmin";
import { EsqueletoCuenta, EsqueletoNav } from "@/components/cuenta/EsqueletoCuenta";
import { NavCuenta } from "@/components/cuenta/NavCuenta";
import { esSesionDeAdmin } from "@/lib/admin/acceso";
import { requerirCliente } from "@/lib/cuenta/acceso";

export const metadata: Metadata = {
  title: "Mi cuenta",
  robots: { index: false, follow: false },
};

// Todo depende de la sesión: se renderiza en cada petición.
export const instant = false;

export default function LayoutCuenta({ children }: { children: React.ReactNode }) {
  return (
    <main id="contenido" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      {/* La sesión se comprueba dentro de Suspense: mientras tanto se ve el
          esqueleto en vez de quedarse en la página anterior. */}
      <Suspense fallback={<EsqueletoCuenta />}>
        <ContenidoCuenta>{children}</ContenidoCuenta>
      </Suspense>
    </main>
  );
}

// El layout no se vuelve a ejecutar al navegar: cada página llama además a
// requerirCliente().
async function ContenidoCuenta({ children }: { children: React.ReactNode }) {
  const usuario = await requerirCliente();
  if (await esSesionDeAdmin(usuario)) return <AvisoAdmin />;

  return (
    <>
      <p className="text-sm font-semibold text-gray-text">Mi cuenta</p>
      <p className="mb-6 min-w-0 break-words text-ink">{usuario.email}</p>
      {/* En celular las tarjetas van arriba; desde 768 px, a la izquierda. */}
      <div className="grid gap-8 md:grid-cols-[15rem_minmax(0,1fr)] md:items-start lg:gap-12">
        {/* usePathname exige Suspense en rutas con parámetros. */}
        <Suspense fallback={<EsqueletoNav />}>
          <NavCuenta />
        </Suspense>
        <div className="min-w-0">{children}</div>
      </div>
    </>
  );
}
