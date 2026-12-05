import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando tus pedidos">
      <Hueso className="mb-[2.1875rem] h-9 w-48" />
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-2xl border border-gray-line p-4">
            <div className="flex h-6 items-center justify-between gap-4">
              <Hueso className="h-4 w-36" />
              <Hueso className="h-4 w-20" />
            </div>
            <div className="mt-1 flex h-6 items-center">
              <Hueso className="h-4 w-3/5" />
            </div>
            <div className="flex h-5 items-center">
              <Hueso className="h-3 w-2/5" />
            </div>
          </div>
        ))}
      </div>
    </Cargando>
  );
}
