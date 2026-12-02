import { BarraAdmin } from "@/components/admin/BarraAdmin";
import { requerirAdmin } from "@/lib/admin/acceso";

// Todo el panel depende de la sesión: se renderiza en cada petición y puede
// bloquear mientras la comprueba (así la redirección ocurre antes de enviar
// contenido).
export const instant = false;

export default async function LayoutPanel({
  children,
}: {
  children: React.ReactNode;
}) {
  const usuario = await requerirAdmin();

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <BarraAdmin correo={usuario.email ?? ""} />
      <main
        id="contenido"
        className="min-w-0 flex-1 bg-neutral px-4 py-8 md:px-8 lg:ml-64"
      >
        {children}
      </main>
    </div>
  );
}
