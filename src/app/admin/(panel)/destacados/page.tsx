import type { Metadata } from "next";
import { SeccionPendiente } from "@/components/admin/SeccionPendiente";
import { requerirAdmin } from "@/lib/admin/acceso";

export const metadata: Metadata = { title: "Destacados · Panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

export default async function PaginaDestacados() {
  await requerirAdmin();
  return <SeccionPendiente titulo="Destacados" />;
}
