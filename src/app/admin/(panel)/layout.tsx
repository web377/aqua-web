import { ActividadPanel } from "@/components/admin/ActividadPanel";
import { BarraAdmin } from "@/components/admin/BarraAdmin";
import { ActivarRevelado } from "@/components/inicio/ActivarRevelado";
import { requerirAdmin } from "@/lib/admin/acceso";
import { contarPorConfirmar } from "@/lib/admin/pedidos";

// Todo el panel depende de la sesión: se renderiza en cada petición y puede
// bloquear mientras la comprueba (así la redirección ocurre antes de enviar
// contenido).
export const instant = false;

// requerirAdmin() va primero: antes de él no hay consultas ni cálculos de tiempo.
export default async function LayoutPanel({
  children,
}: {
  children: React.ReactNode;
}) {
  const usuario = await requerirAdmin();
  // Si el conteo falla no se cae todo el panel: error.tsx no cubre al layout.
  const porConfirmar = await contarPorConfirmar().catch(() => 0);

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <BarraAdmin correo={usuario.email ?? ""} porConfirmar={porConfirmar} />
      <main
        id="contenido"
        data-panel
        className="min-w-0 flex-1 bg-warm px-4 py-8 md:px-8 lg:ml-64"
      >
        {children}
        <ActivarRevelado />
        <ActividadPanel />
      </main>
    </div>
  );
}
