import { Cargando, Hueso } from "@/components/ui/Esqueleto";

const tarjeta = "space-y-4 rounded-2xl border border-gray-line bg-white p-5";

export default function CargandoPanel() {
  return (
    <Cargando texto="Cargando el producto">
      <Hueso className="mb-6 h-9 w-48" />
      <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className={tarjeta}>
          <Hueso className="h-6 w-24" />
          <Hueso className="aspect-square w-full rounded-xl" />
          <Hueso className="h-11 w-full" />
        </div>
        <div className="space-y-6">
          <div className={tarjeta}>
            <Hueso className="h-6 w-48" />
            <Hueso className="h-36 w-full" />
            <Hueso className="h-11 w-56" />
          </div>
          <div className={tarjeta}>
            <Hueso className="h-6 w-40" />
            {[0, 1, 2].map((i) => (
              <Hueso key={i} className="h-12 w-full" />
            ))}
          </div>
        </div>
      </div>
    </Cargando>
  );
}
