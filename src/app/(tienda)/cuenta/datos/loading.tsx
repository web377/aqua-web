import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando tus datos">
      <Hueso className="mb-8 h-9 w-48" />
      <div className="space-y-4 rounded-lg border border-gray-line p-4 sm:p-6">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Hueso className="h-4 w-32" />
            <Hueso className="h-11 w-full" />
          </div>
        ))}
        <Hueso className="h-11 w-36" />
      </div>
    </Cargando>
  );
}
