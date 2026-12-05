// Misma forma que DetalleDelPedido: estado, fecha y método, productos y total.
import { Hueso } from "@/components/ui/Esqueleto";

export function DetalleEsqueleto() {
  return (
    <>
      <div className="mt-2 flex h-7 items-center">
        <Hueso className="h-5 w-2/5" />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Hueso className="h-11" />
        <Hueso className="h-11" />
      </div>
      <Hueso className="mt-5 h-4 w-24" />
      <div className="mt-2 divide-y divide-gray-line">
        {[0, 1].map((i) => (
          <div key={i} className="flex h-10 items-center">
            <Hueso className="h-4 w-3/4" />
          </div>
        ))}
      </div>
      <div className="mt-2 flex h-10 items-end justify-between border-t border-gray-line">
        <Hueso className="h-5 w-16" />
        <Hueso className="h-5 w-24" />
      </div>
    </>
  );
}
