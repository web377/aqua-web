import type { Metadata } from "next";
import { PreciosRibi } from "@/components/admin/PreciosRibi";
import { requerirAdmin } from "@/lib/admin/acceso";
import { leerPreciosRibi } from "@/lib/admin/precios";

export const metadata: Metadata = { title: "Precios Ribi · Panel" };

export const instant = false;

export default async function PaginaPreciosRibi() {
  await requerirAdmin();
  const { ultima, retenidos, desactivaciones } = await leerPreciosRibi();

  return (
    <>
      <h1 className="acento mb-6 text-2xl font-bold tracking-tight text-primary md:text-3xl">
        Precios Ribi
      </h1>
      <PreciosRibi ultima={ultima} retenidos={retenidos} desactivaciones={desactivaciones} />
    </>
  );
}
