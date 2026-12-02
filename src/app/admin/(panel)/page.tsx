import type { Metadata } from "next";
import { SeccionPendiente } from "@/components/admin/SeccionPendiente";
import { requerirAdmin } from "@/lib/admin/acceso";

export const metadata: Metadata = { title: "Inicio del panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

export default async function PaginaInicioPanel() {
  // Cada página comprueba la sesión: el layout no se vuelve a ejecutar al
  // navegar entre secciones.
  await requerirAdmin();
  return <SeccionPendiente titulo="Inicio" />;
}
