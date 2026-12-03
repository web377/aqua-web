import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando tus pedidos">
      <Hueso className="mb-8 h-9 w-48" />
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-3 rounded-xl border border-gray-line p-4">
            <div className="flex justify-between gap-4">
              <Hueso className="h-5 w-36" />
              <Hueso className="h-5 w-20" />
            </div>
            <Hueso className="h-4 w-3/5" />
            <Hueso className="h-3 w-2/5" />
          </div>
        ))}
      </div>
    </Cargando>
  );
}
