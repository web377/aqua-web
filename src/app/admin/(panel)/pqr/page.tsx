import type { Metadata } from "next";
import { SeccionPendiente } from "@/components/admin/SeccionPendiente";
import { requerirAdmin } from "@/lib/admin/acceso";

export const metadata: Metadata = { title: "PQR · Panel" };

// Redirige si no hay sesión: no puede ser una navegación instantánea.
export const instant = false;

export default async function PaginaPqr() {
  await requerirAdmin();
  return <SeccionPendiente titulo="PQR" />;
}
