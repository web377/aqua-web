// A diferencia del layout, se vuelve a montar al cambiar de sección: así cada
// una entra con la misma animación suave.
export default function PlantillaCuenta({ children }: { children: React.ReactNode }) {
  return <div className="aparecer">{children}</div>;
}
