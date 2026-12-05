import { Cargando, Hueso } from "@/components/ui/Esqueleto";

export default function CargandoConsulta() {
  return (
    <main id="contenido" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="acento mb-3 text-3xl font-bold text-primary">Consultar pedido</h1>
      <p className="mb-4">Escribe el número del pedido y el correo que usaste al hacerlo.</p>
      <Cargando
        texto="Cargando el formulario"
        className="space-y-4 rounded-2xl border border-gray-line p-4 sm:p-6"
      >
        <div>
          <div className="mb-1 flex h-6 items-center">
            <Hueso className="h-4 w-36" />
          </div>
          <Hueso className="h-11 w-full" />
          <Hueso className="mt-2 h-3 w-40" />
        </div>
        <div>
          <div className="mb-1 flex h-6 items-center">
            <Hueso className="h-4 w-36" />
          </div>
          <Hueso className="h-11 w-full" />
        </div>
        <Hueso className="h-[65px] w-[300px] max-w-full" />
        {/* Espacio del aviso. */}
        <div />
        <Hueso className="h-11 w-full" />
      </Cargando>
    </main>
  );
}
