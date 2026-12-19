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

const variacionFormatter = new Intl.NumberFormat("es-CO", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/** 0.25 → "+25 %"; -0.5 → "-50 %". */
export function formatVariacion(fraccion: number): string {
  return variacionFormatter.format(fraccion);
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

// Una hora de reloj de pared ("17:00") no es un instante: se formatea en UTC
// para que la zona horaria del servidor no la desplace.
const hourFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** "08:00" → "8:00 a. m."; "17:00" → "5:00 p. m.". */
export function formatHora(hora: string): string {
  const partes = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora);
  if (!partes) {
    throw new Error('formatHora: la hora debe tener formato "HH:MM" de 24 horas');
  }
  return hourFormatter.format(
    new Date(Date.UTC(1970, 0, 1, Number(partes[1]), Number(partes[2]))),
  );
}

/** "8:00 a. m. – 5:00 p. m." o "Cerrado" si el día no tiene horario (abre/cierra en null). */
export function formatHorario(dia: {
  abre: string | null;
  cierra: string | null;
}): string {
  return dia.abre && dia.cierra
    ? `${formatHora(dia.abre)} – ${formatHora(dia.cierra)}`
    : "Cerrado";
}

const horaBogota = new Intl.DateTimeFormat("es-CO", {
  timeZone: "America/Bogota",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Fecha corta y hora de un instante, en hora de Bogotá. */
export function formatFechaHora(fecha: Date | string): string {
  const date = typeof fecha === "string" ? new Date(fecha) : fecha;
  return `${formatDate(date)}, ${horaBogota.format(date)}`;
}

const diaLargo = new Intl.DateTimeFormat("es-CO", {
  timeZone: "America/Bogota",
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** "Lunes 14 de diciembre", en hora de Bogotá. */
export function formatDiaLargo(fecha: Date): string {
  const texto = diaLargo.format(fecha).replace(",", "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const diaMes = new Intl.DateTimeFormat("es-CO", {
  timeZone: "America/Bogota",
  day: "numeric",
  month: "short",
});

/** "2026-12-04" → "4 dic". Un día sin hora se toma al mediodía de Bogotá. */
export function formatDiaMes(dia: string): string {
  const date = new Date(`${dia}T12:00:00-05:00`);
  if (Number.isNaN(date.getTime())) {
    throw new Error("formatDiaMes: fecha no válida");
  }
  return diaMes.format(date);
}

/** Hora del día de un instante, en hora de Bogotá ("3:05 p. m."). */
export function formatHoraBogota(fecha: Date): string {
  return horaBogota.format(fecha);
}
