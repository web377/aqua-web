import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { business } from "@content/business";
import { FormularioIngreso } from "@/components/admin/FormularioIngreso";
import { esAdmin, estadoSesionPanel } from "@/lib/admin/acceso";
import { crearClienteSesion } from "@/lib/supabase/sesion";

export const metadata: Metadata = { title: "Ingresar al panel" };

// Depende de la sesión (cookies): se renderiza en cada petición.
export const instant = false;

export default async function PaginaIngreso({
  searchParams,
}: PageProps<"/admin/ingresar">) {
  const supabase = await crearClienteSesion();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Misma condición que requerirAdmin: si no, las dos páginas se redirigirían
  // entre sí sin parar.
  if (esAdmin(user) && (await estadoSesionPanel(supabase)) === "vigente") redirect("/admin");

  const { error, motivo } = await searchParams;

  return (
    <main
      id="contenido"
      className="flex flex-1 items-center justify-center bg-neutral px-4 py-12"
    >
      <div className="w-full max-w-sm rounded-2xl border border-gray-line bg-white p-6 shadow-suave md:p-8">
        <Image
          src="/brand/logo-aqua-header.png"
          alt={business.tradeName}
          width={895}
          height={487}
          priority
          className="mx-auto h-16 w-auto"
        />
        <h1 className="mb-6 mt-4 text-center text-2xl font-bold text-primary">
          Panel de Aqua
        </h1>
        {motivo === "sesion_vencida" && (
          <p role="status" className="mb-4 rounded-md bg-amber-100 p-3 font-semibold text-amber-900">
            Por seguridad cerramos tu sesión. Vuelve a ingresar.
          </p>
        )}
        <FormularioIngreso
          errorInicial={
            error === "sin_acceso"
              ? "Esta cuenta no tiene acceso al panel."
              : undefined
          }
        />
      </div>
    </main>
  );
}
