import type { Metadata } from "next";
import { FormularioCheckout } from "@/components/checkout/FormularioCheckout";

export const metadata: Metadata = {
  title: "Finalizar pedido",
  robots: { index: false, follow: false },
};

export default function PaginaCheckout() {
  return (
    <main id="contenido" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <h1 className="acento mb-6 text-3xl font-bold text-primary">Finalizar pedido</h1>
      <FormularioCheckout />
    </main>
  );
}
