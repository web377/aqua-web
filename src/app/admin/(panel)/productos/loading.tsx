import { Cargando, FilasEsqueleto, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoPanel() {
  return (
    <Cargando texto="Cargando productos">
      <Hueso className="mb-6 h-9 w-48" />
      <div className="mb-7 flex flex-wrap items-end gap-4">
        <Hueso className="h-11 w-full sm:w-72" />
        <Hueso className="h-11 w-full sm:w-64" />
        <Hueso className="h-11 w-24" />
      </div>
      <FilasEsqueleto cantidad={7} foto />
    </Cargando>
  );
}
