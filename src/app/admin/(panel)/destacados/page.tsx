import type { Metadata } from "next";
import { SeccionDestacados } from "@/components/admin/SeccionDestacados";
import { requerirAdmin } from "@/lib/admin/acceso";
import { obtenerSecciones } from "@/lib/admin/destacados";
import { MAX_EN_INICIO } from "@/lib/catalogo/inicio";

export const metadata: Metadata = { title: "Destacados · Panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

export default async function PaginaDestacados() {
  await requerirAdmin();
  const secciones = await obtenerSecciones();

  return (
    <>
      <h1 className="acento mb-6 text-3xl font-bold tracking-tight text-primary">
        Destacados
      </h1>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {secciones.map((seccion) => (
          <SeccionDestacados
            key={seccion.id}
            id={seccion.id}
            titulo={seccion.titulo}
            maximoEnInicio={MAX_EN_INICIO}
            productos={seccion.productos}
            disponibles={seccion.disponibles}
          />
        ))}
      </div>
    </>
  );
}
