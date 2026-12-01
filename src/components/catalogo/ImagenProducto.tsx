// Las imágenes de Storage se conectan en una tarea posterior; por ahora todos
// los productos muestran este recuadro 1:1.
export function ImagenProducto({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex aspect-square items-center justify-center bg-neutral p-4 text-center text-sm text-gray-text ${className}`}
    >
      Imagen próximamente
    </div>
  );
}
