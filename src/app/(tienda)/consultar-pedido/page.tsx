import type { Metadata } from "next";
import { business } from "@content/business";
import { FormularioConsulta } from "@/components/pedidos/FormularioConsulta";

export const metadata: Metadata = {
  title: "Consultar pedido",
  description: `Consulta el estado de tu pedido en ${business.tradeName}.`,
  alternates: { canonical: "/consultar-pedido" },
};

export default function PaginaConsultarPedido() {
  return (
    <main id="contenido" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="acento mb-3 text-3xl font-bold text-primary">Consultar pedido</h1>
      <p className="mb-4">
        Escribe el número del pedido y el correo que usaste al hacerlo.
      </p>
      <FormularioConsulta />
    </main>
  );
}
