import { Cargando, FilasEsqueleto, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoPanel() {
  return (
    <Cargando texto="Cargando productos">
      <Hueso className="mb-6 h-9 w-48" />
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <Hueso className="h-11 w-full sm:w-72" />
        <Hueso className="h-11 w-full sm:w-60" />
        <Hueso className="h-11 w-full sm:w-56" />
        <Hueso className="h-11 w-24" />
      </div>
      <div className="mb-8 flex flex-wrap gap-2">
        {["w-24", "w-36", "w-28", "w-52", "w-28", "w-28", "w-32"].map((ancho, i) => (
          <Hueso key={i} className={`h-11 rounded-full ${ancho}`} />
        ))}
      </div>
      <FilasEsqueleto cantidad={7} foto />
    </Cargando>
  );
}
