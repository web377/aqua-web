// Etiquetas de Nuevo y Destacado. Blanco sobre brand-red: contraste 5,01.

export function Etiquetas({
  nuevo,
  destacado,
  className = "",
}: {
  nuevo: boolean;
  destacado: boolean;
  className?: string;
}) {
  if (!nuevo && !destacado) return null;
  const clase = "rounded-full bg-brand-red px-2 py-0.5 text-xs font-bold text-white";
  return (
    <span className={`flex flex-wrap gap-1 ${className}`}>
      {nuevo && <span className={clase}>Nuevo</span>}
      {destacado && <span className={clase}>Destacado</span>}
    </span>
  );
}
