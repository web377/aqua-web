import type { Metadata } from "next";

// Nada del panel debe indexarse (además de la cabecera X-Robots-Tag).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// El panel se decide por la sesión de cada petición: no se valida ni se exige
// navegación instantánea (sin esto, desarrollo marca como error cada
// redirección a /admin/ingresar).
export const instant = false;

export default function LayoutAdmin({ children }: { children: React.ReactNode }) {
  return children;
}
