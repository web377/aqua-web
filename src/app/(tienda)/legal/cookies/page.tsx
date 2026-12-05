// Política de cookies.
import type { Metadata } from "next";
import { cookies } from "@content/legal/cookies";
import { DocumentoLegal } from "@/components/legal/DocumentoLegal";
import { canonica } from "@/lib/seo/sitio";

export const metadata: Metadata = {
  alternates: canonica("/legal/cookies"),
  title: cookies.title,
};

export default function PaginaCookies() {
  return <DocumentoLegal documento={cookies} />;
}
