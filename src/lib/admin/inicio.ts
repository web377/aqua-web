// Lógica pura del inicio del panel: saludo, PQR por vencer y la línea que resume
// el día. Sin acceso a datos, para poder probarla.

const horaDeBogota = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Bogota",
  hour: "numeric",
  hourCycle: "h23",
});

export function saludo(ahora: Date): "Buenos días" | "Buenas tardes" | "Buenas noches" {
  const hora = Number(horaDeBogota.format(ahora));
  if (hora >= 5 && hora < 12) return "Buenos días";
  if (hora >= 12 && hora < 19) return "Buenas tardes";
  return "Buenas noches";
}

/** Plazo legal para responder un reclamo del consumidor, en días hábiles. */
export const PLAZO_PQR_DIAS_HABILES = 15;
/** Desde que quedan estos días hábiles o menos, la PQR se marca "por vencer". */
export const AVISO_PQR_DIAS_HABILES = 5;

const DIA_MS = 86_400_000;
// Colombia no cambia de hora: siempre UTC-5.
const diaDeBogota = (fecha: Date) => Math.floor((fecha.getTime() - 5 * 3_600_000) / DIA_MS);

/**
 * Días de lunes a viernes después del día en que llegó. No descuenta festivos:
 * así el aviso sale antes, nunca tarde.
 */
export function diasHabilesDesde(desde: Date, ahora: Date): number {
  const fin = diaDeBogota(ahora);
  let dias = 0;
  for (let dia = diaDeBogota(desde) + 1; dia <= fin; dia++) {
    // El día 0 (1 de enero de 1970) fue jueves.
    const semana = (dia + 4) % 7;
    if (semana !== 0 && semana !== 6) dias++;
  }
  return dias;
}

/** Incluye las que ya se pasaron del plazo. */
export function pqrPorVencer(creadoEn: string, ahora: Date): boolean {
  return (
    diasHabilesDesde(new Date(creadoEn), ahora) >=
    PLAZO_PQR_DIAS_HABILES - AVISO_PQR_DIAS_HABILES
  );
}

/** null = no se pudo consultar. */
export type CifrasHoy = {
  porConfirmar: number | null;
  porDespachar: number | null;
  pqrAbiertas: number | null;
  errorRibi: number | null;
};

const lista = new Intl.ListFormat("es-CO", { type: "conjunction" });
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function resumenDelDia({
  porConfirmar,
  porDespachar,
  pqrAbiertas,
  errorRibi,
}: CifrasHoy): string {
  const pendientes = [
    {
      n: porConfirmar,
      corto: ["pago por confirmar", "pagos por confirmar"],
      solo: ["pedido esperando confirmación de pago", "pedidos esperando confirmación de pago"],
    },
    {
      n: porDespachar,
      corto: ["pedido por despachar", "pedidos por despachar"],
      solo: ["pedido pagado por enviar o entregar", "pedidos pagados por enviar o entregar"],
    },
    {
      n: pqrAbiertas,
      corto: ["PQR abierta", "PQR abiertas"],
      solo: ["PQR abierta", "PQR abiertas"],
    },
    {
      n: errorRibi,
      corto: ["pedido con error en Ribi", "pedidos con error en Ribi"],
      solo: ["pedido con error en Ribi", "pedidos con error en Ribi"],
    },
  ].filter((p) => p.n !== null && p.n > 0);

  if (pendientes.length === 0) {
    // Sin una de las consultas no se puede asegurar que no haya pendientes.
    return [porConfirmar, porDespachar, pqrAbiertas, errorRibi].includes(null)
      ? "No pudimos cargar todo el resumen de hoy. Recarga la página."
      : "Todo al día. ¡Buen trabajo!";
  }
  if (pendientes.length === 1) {
    const [{ n, solo }] = pendientes;
    return `Tienes ${plural(n as number, solo[0], solo[1])}.`;
  }
  return `Tienes ${lista.format(
    pendientes.map(({ n, corto }) => plural(n as number, corto[0], corto[1])),
  )}.`;
}
