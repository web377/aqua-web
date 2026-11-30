// Único punto de formato de precios y fechas (es-CO, zona America/Bogota).

const copFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function formatCOP(valor: number): string {
  if (!Number.isFinite(valor) || valor < 0) {
    throw new Error("formatCOP: el valor debe ser un número finito y no negativo");
  }
  return copFormatter.format(valor);
}

const dateFormatters = {
  corta: new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }),
  larga: new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "numeric",
    month: "long",
    year: "numeric",
  }),
} as const;

export function formatDate(
  fecha: Date | string,
  estilo: "corta" | "larga" = "corta",
): string {
  const date = typeof fecha === "string" ? new Date(fecha) : fecha;
  if (Number.isNaN(date.getTime())) {
    throw new Error("formatDate: fecha no válida");
  }
  return dateFormatters[estilo].format(date);
}
