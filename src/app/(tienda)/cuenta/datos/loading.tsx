import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando tus datos">
      <Hueso className="mb-[2.1875rem] h-9 w-48" />
      <div className="space-y-4 rounded-2xl border border-gray-line p-4 sm:p-6">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i}>
            <div className="mb-1 flex h-6 items-center">
              <Hueso className="h-4 w-32" />
            </div>
            <Hueso className="h-11 w-full" />
            {/* El celular lleva una línea de ayuda. */}
            {i === 3 && <Hueso className="mt-2 h-3 w-20" />}
          </div>
        ))}
        {/* Espacio del aviso. */}
        <div />
        <Hueso className="h-11 w-36" />
      </div>
    </Cargando>
  );
}
