// Al renderizar una página no se pueden borrar cookies: requerirAdmin manda aquí
// para cerrar la sesión vencida. Si alguien llega con la sesión vigente, no se
// cierra nada.
import { redirect } from "next/navigation";
import { requerirAdmin } from "@/lib/admin/acceso";

export async function GET() {
  await requerirAdmin();
  redirect("/admin");
}
