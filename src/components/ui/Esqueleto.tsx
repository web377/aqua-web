// Piezas de carga con la forma del contenido real. El texto para lectores de
// pantalla va una sola vez; los bloques son decorativos.

export function Hueso({ className = "" }: { className?: string }) {
  return <div className={`esqueleto ${className}`} />;
}

export function Cargando({
  texto,
  className,
  children,
}: {
  texto: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p role="status" className="sr-only">
        {texto}
      </p>
      <div aria-hidden="true" className={className}>
        {children}
      </div>
    </div>
  );
}

/** Misma forma que TarjetaProducto: imagen cuadrada, nombre, línea y precio. */
export function TarjetasEsqueleto({ cantidad }: { cantidad: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: cantidad }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-lg border border-gray-line">
          <Hueso className="aspect-square rounded-none" />
          <div className="space-y-2 p-3">
            <Hueso className="h-4 w-5/6" />
            <Hueso className="h-3 w-1/2" />
            <Hueso className="mt-4 h-5 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Filas de una lista dentro de un recuadro (pedidos, productos, PQR). */
export function FilasEsqueleto({ cantidad, foto = false }: { cantidad: number; foto?: boolean }) {
  return (
    <div className="divide-y divide-gray-line rounded-2xl border border-gray-line bg-white">
      {Array.from({ length: cantidad }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-4">
          {foto && <Hueso className="size-14 shrink-0" />}
          <div className="flex-1 space-y-2">
            <Hueso className="h-4 w-2/5" />
            <Hueso className="h-3 w-3/5" />
          </div>
          <Hueso className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
