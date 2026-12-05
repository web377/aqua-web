// Política de tratamiento de datos personales.
import type { Metadata } from "next";
import { datos } from "@content/legal/datos";
import { DocumentoLegal } from "@/components/legal/DocumentoLegal";
import { canonica } from "@/lib/seo/sitio";

export const metadata: Metadata = {
  alternates: canonica("/legal/datos"),
  title: datos.title,
};

export default function PaginaDatos() {
  return <DocumentoLegal documento={datos} />;
}
