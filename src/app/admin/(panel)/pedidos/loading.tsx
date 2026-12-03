import { Cargando, FilasEsqueleto, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoPanel() {
  return (
    <Cargando texto="Cargando pedidos">
      <Hueso className="mb-6 h-9 w-48" />
      <div className="mb-5 flex gap-4 overflow-hidden border-b border-gray-line pb-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Hueso key={i} className="h-5 w-24 shrink-0" />
        ))}
      </div>
      <Hueso className="mb-4 h-11 w-full sm:max-w-sm" />
      <FilasEsqueleto cantidad={6} />
    </Cargando>
  );
}
