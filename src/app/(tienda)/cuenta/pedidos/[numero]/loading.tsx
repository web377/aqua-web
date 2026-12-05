import { DetalleEsqueleto } from "@/components/pedidos/DetalleEsqueleto";
import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando el pedido">
      {/* Enlace "Volver a mis pedidos". */}
      <div className="flex h-11 items-center">
        <Hueso className="h-4 w-40" />
      </div>
      <div className="mt-2 rounded-2xl border border-gray-line p-4 sm:p-6">
        <Hueso className="mb-[0.6875rem] h-8 w-56" />
        <DetalleEsqueleto />
      </div>
    </Cargando>
  );
}
