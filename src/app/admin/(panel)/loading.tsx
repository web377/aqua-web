import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoPanel() {
  return (
    <Cargando texto="Cargando el inicio del panel">
      <Hueso className="mb-6 h-9 w-48" />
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
