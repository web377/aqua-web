import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AgregarDesdeRibi } from "@/components/admin/AgregarDesdeRibi";
import { requerirAdmin } from "@/lib/admin/acceso";
import { listarLineasAdmin, listarProductosAdmin } from "@/lib/admin/productos";

export const metadata: Metadata = { title: "Agregar desde Ribi · Panel" };

export const instant = false;

export default async function PaginaAgregarDesdeRibi() {
  await requerirAdmin();
  const [lineas, productos] = await Promise.all([listarLineasAdmin(), listarProductosAdmin()]);

  return (
    <>
      <Link
        href="/admin/productos"
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-2"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver a productos
      </Link>
      <h1 className="acento mb-6 mt-2 text-2xl font-bold tracking-tight text-primary md:text-3xl">
        Agregar desde Ribi
      </h1>
      <AgregarDesdeRibi
        lineas={lineas}
        productos={productos.map((p) => ({ id: p.id, nombre: p.nombre, linea: p.lineas.nombre }))}
      />
    </>
  );
}
