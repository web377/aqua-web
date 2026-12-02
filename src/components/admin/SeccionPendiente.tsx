export function SeccionPendiente({ titulo }: { titulo: string }) {
  return (
    <>
      <h1 className="mb-3 text-3xl font-bold tracking-tight text-primary">
        {titulo}
      </h1>
      <p className="text-gray-text">
        Esta sección se construye en la siguiente tarea.
      </p>
    </>
  );
}
