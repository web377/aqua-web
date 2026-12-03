import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando tus direcciones">
      <Hueso className="mb-8 h-9 w-48" />
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-3 rounded-lg border border-gray-line p-4">
            <Hueso className="h-5 w-3/5" />
            <Hueso className="h-4 w-2/5" />
            <div className="flex gap-3">
              <Hueso className="h-11 w-24" />
              <Hueso className="h-11 w-24" />
            </div>
          </div>
        ))}
      </div>
    </Cargando>
  );
}
