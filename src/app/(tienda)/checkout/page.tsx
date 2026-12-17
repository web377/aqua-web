import type { Metadata } from "next";
import { FormularioCheckout } from "@/components/checkout/FormularioCheckout";
import { pagosEnLineaActivos } from "@/lib/pagos/mercadopago/config";

export const metadata: Metadata = {
  title: "Finalizar pedido",
  robots: { index: false, follow: false },
};

export default function PaginaCheckout() {
  return (
    <main id="contenido" className="group/pedido mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      {/* Con el pedido ya creado, el protagonista es el agradecimiento. */}
      <h1 className="acento mb-6 text-3xl font-bold text-primary group-has-[[data-confirmacion]]/pedido:sr-only">
        Finalizar pedido
      </h1>
      <FormularioCheckout pagoEnLinea={pagosEnLineaActivos()} />
    </main>
  );
}
