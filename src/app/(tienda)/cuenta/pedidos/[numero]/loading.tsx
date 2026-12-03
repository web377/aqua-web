import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando el pedido">
      <Hueso className="mb-8 h-9 w-48" />
      <div className="space-y-4 rounded-lg border border-gray-line p-4 sm:p-6">
        <Hueso className="h-5 w-1/2" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Hueso className="h-10" />
          <Hueso className="h-10" />
        </div>
        {[0, 1, 2].map((i) => (
          <Hueso key={i} className="h-5 w-full" />
        ))}
        <Hueso className="h-7 w-full" />
      </div>
    </Cargando>
  );
}
