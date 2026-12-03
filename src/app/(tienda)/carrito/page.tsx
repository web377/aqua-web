import type { Metadata } from "next";
import { CarritoContenido } from "@/components/carrito/CarritoContenido";

export const metadata: Metadata = {
  title: "Carrito",
  robots: { index: false, follow: false },
};

export default function PaginaCarrito() {
  return (
    <main id="contenido" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <h1 className="acento mb-6 text-3xl font-bold text-primary">Tu carrito</h1>
      <CarritoContenido />
    </main>
  );
}
