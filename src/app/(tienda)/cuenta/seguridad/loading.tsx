import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoSeccion() {
  return (
    <Cargando texto="Cargando seguridad">
      <Hueso className="mb-8 h-9 w-48" />
      <div className="space-y-3">
        <Hueso className="h-6 w-40" />
        <Hueso className="h-4 w-3/4" />
        <Hueso className="h-11 w-40" />
      </div>
    </Cargando>
  );
}
