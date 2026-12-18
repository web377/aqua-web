// Separador decorativo entre franjas de color. `fondo` es el color de la franja
// de arriba y `relleno` el de la de abajo (clases completas, para que Tailwind
// las vea). El SVG se estira al ancho sin crear scroll horizontal.
export function Ola({ fondo, relleno }: { fondo: string; relleno: string }) {
  return (
    <div aria-hidden="true" className={`${fondo} leading-[0]`}>
      <svg
        viewBox="0 0 1440 48"
        preserveAspectRatio="none"
        className={`block h-8 w-full md:h-12 ${relleno}`}
      >
        <path
          fill="currentColor"
          d="M0,24 C240,48 480,0 720,24 C960,48 1200,0 1440,24 L1440,48 L0,48 Z"
        />
      </svg>
    </div>
  );
}
