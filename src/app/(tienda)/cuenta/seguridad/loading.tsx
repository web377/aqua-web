import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando seguridad">
      <Hueso className="mb-[2.1875rem] h-9 w-48" />
      <div className="mb-2 flex h-7 items-center">
        <Hueso className="h-5 w-40" />
      </div>
      <div className="mb-3 flex h-6 items-center">
        <Hueso className="h-4 w-3/4" />
      </div>
      <Hueso className="h-11 w-40" />
    </Cargando>
  );
}
