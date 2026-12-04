import type { Metadata } from "next";
import { canonica } from "@/lib/seo/sitio";
import { business } from "@content/business";
import { FormularioPqr } from "@/components/pqr/FormularioPqr";

export const metadata: Metadata = {
  alternates: canonica("/pqr"),
  title: "Peticiones, quejas y reclamos",
  description: `Radica una petición, queja, reclamo o sugerencia ante ${business.tradeName}.`,
};

export default function PaginaPqr() {
  return (
    <main id="contenido" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="acento mb-3 text-3xl font-bold text-primary">
        Peticiones, quejas y reclamos
      </h1>
      <FormularioPqr />
    </main>
  );
}
