import type { Metadata } from "next";
import { SeccionPendiente } from "@/components/admin/SeccionPendiente";
import { requerirAdmin } from "@/lib/admin/acceso";

export const metadata: Metadata = { title: "Productos · Panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

export default async function PaginaProductosPanel() {
  await requerirAdmin();
  return <SeccionPendiente titulo="Productos" />;
}
