import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoPanel() {
  return (
    <Cargando texto="Cargando el inicio del panel">
      {/* Saludo, fecha y resumen del día; luego las tarjetas de "Hoy". */}
      <Hueso className="mb-2 h-10 w-80 max-w-full" />
      <Hueso className="mb-3 h-5 w-48" />
      <Hueso className="mb-8 h-6 w-96 max-w-full" />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Hueso key={i} className="h-44 rounded-2xl" />
        ))}
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Hueso key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Hueso className="mb-6 h-72 rounded-2xl" />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-4 rounded-2xl border border-gray-line bg-white p-5">
          <Hueso className="h-6 w-48" />
          {Array.from({ length: 4 }, (_, i) => (
            <Hueso key={i} className="h-11 w-full" />
          ))}
        </div>
        <div className="space-y-4 rounded-2xl border border-gray-line bg-white p-5">
          <Hueso className="h-6 w-48" />
          {Array.from({ length: 3 }, (_, i) => (
            <Hueso key={i} className="h-11 w-full" />
          ))}
        </div>
      </div>
    </Cargando>
  );
}
