// Políticas de venta.
import type { Metadata } from "next";
import { terminos } from "@content/legal/terminos";
import { DocumentoLegal } from "@/components/legal/DocumentoLegal";
import { canonica } from "@/lib/seo/sitio";

export const metadata: Metadata = {
  alternates: canonica("/legal/terminos"),
  title: terminos.title,
};

export default function PaginaTerminos() {
  return <DocumentoLegal documento={terminos} />;
}
