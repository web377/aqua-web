import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando tus direcciones">
      <Hueso className="mb-[2.1875rem] h-9 w-48" />
      {/* El margen superior es el del aviso de la sección. */}
      <div className="mt-4 space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-2xl border border-gray-line p-4">
            <div className="flex h-6 items-center">
              <Hueso className="h-4 w-3/5" />
            </div>
            <div className="flex h-6 items-center">
              <Hueso className="h-4 w-2/5" />
            </div>
            <div className="mt-3 flex gap-3">
              <Hueso className="h-11 w-24" />
              <Hueso className="h-11 w-24" />
            </div>
          </div>
        ))}
      </div>
    </Cargando>
  );
}
