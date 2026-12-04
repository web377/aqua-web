// Cálculo de las estadísticas del panel a partir de lo que devuelve la función
// SQL estadisticas_panel(). Sin acceso a datos: se puede probar solo.

export type Estadisticas = {
  ventasMes: number;
  /** Ventas del mismo período del mes anterior, no del mes completo. */
  ventasMesAnterior: number;
  /** Variación en %; null si ese período no tuvo ventas. */
  variacion: number | null;
  pedidosCreados: number;
  creadosPagados: number;
  /** null si no hubo pedidos pagados en el mes. */
  ticketPromedio: number | null;
  porDia: { dia: string; total: number }[];
  masVendidos: { nombre: string; unidades: number }[];
};

function entero(valor: unknown): number {
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero < 0) throw new Error("estadisticas_invalidas");
  return Math.round(numero);
}

function lista(valor: unknown): Record<string, unknown>[] {
  if (!Array.isArray(valor)) throw new Error("estadisticas_invalidas");
  return valor as Record<string, unknown>[];
}

export function calcularEstadisticas(crudo: unknown): Estadisticas {
  const d = (crudo ?? {}) as Record<string, unknown>;
  const ventasMes = entero(d.ventas_mes);
  const ventasMesAnterior = entero(d.ventas_mes_anterior);
  const pagados = entero(d.pedidos_pagados_mes);
  return {
    ventasMes,
    ventasMesAnterior,
    variacion:
      ventasMesAnterior === 0
        ? null
        : Math.round(((ventasMes - ventasMesAnterior) / ventasMesAnterior) * 100),
    pedidosCreados: entero(d.pedidos_creados_mes),
    creadosPagados: entero(d.creados_pagados_mes),
    ticketPromedio: pagados === 0 ? null : Math.round(ventasMes / pagados),
    porDia: lista(d.por_dia).map((f) => ({ dia: String(f.dia), total: entero(f.total) })),
    masVendidos: lista(d.mas_vendidos)
      .slice(0, 5)
      .map((f) => ({ nombre: String(f.nombre), unidades: entero(f.unidades) })),
  };
}

/** Textos de la tarjeta de ventas. `cambio` es null si no hay con qué comparar. */
export function textoVariacion(variacion: number | null): {
  cambio: string | null;
  referencia: string;
} {
  if (variacion === null) {
    return { cambio: null, referencia: "Sin ventas en el mismo período del mes anterior." };
  }
  const sentido = variacion < 0 ? "menos" : variacion === 0 ? "de cambio" : "más";
  return {
    cambio: `${Math.abs(variacion)} % ${sentido}`,
    referencia: "vs. mismo período del mes anterior",
  };
}

/** Alto de cada barra entre 0 y 1; un día con ventas nunca queda invisible. */
export function alturasDeBarras(porDia: { total: number }[]): number[] {
  const maximo = Math.max(0, ...porDia.map((d) => d.total));
  return porDia.map((d) => (d.total === 0 ? 0 : Math.max(0.02, d.total / maximo)));
}
