import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormularioIngresoCliente } from "@/components/cuenta/FormularioIngresoCliente";
import { usuarioDeSesion } from "@/lib/cuenta/acceso";

export const metadata: Metadata = {
  title: "Ingresar",
  robots: { index: false, follow: false },
};

// Depende de la sesión (cookies): se renderiza en cada petición.
export const instant = false;

export default async function PaginaIngresar() {
  if (await usuarioDeSesion()) redirect("/cuenta");

  return (
    <main id="contenido" className="mx-auto w-full max-w-md flex-1 px-4 py-8">
      <h1 className="acento mb-3 text-3xl font-bold text-primary">Ingresar</h1>
      <FormularioIngresoCliente />
    </main>
  );
}
