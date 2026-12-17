import "server-only";
// Variables de entorno de Mercado Pago. Funciones puras: reciben el entorno
// para poder probarlas. Los mensajes nunca incluyen valores, solo nombres.

type Entorno = Record<string, string | undefined>;

export type ConfigMercadoPago = {
  accessToken: string;
  webhookSecret: string;
  /** Dirección pública de la tienda, sin barra final. */
  siteUrl: string;
};

const errorDeConfiguracion = (code: string, mensaje: string) =>
  Object.assign(new Error(mensaje), { code });

/** Solo "true" enciende el cobro con Mercado Pago; por defecto está apagado. */
export function pagosActivos(env: Entorno): boolean {
  return env.MP_PAGOS_ACTIVO === "true";
}

/**
 * Solo lee MP_PAGOS_ACTIVO, sin exigir token ni secreto: sirve a la página del
 * checkout para decidir qué mostrar. No es una variable NEXT_PUBLIC.
 */
export function pagosEnLineaActivos(): boolean {
  return pagosActivos(process.env);
}

export function leerConfigMercadoPago(env: Entorno): ConfigMercadoPago {
  if (!pagosActivos(env)) {
    throw errorDeConfiguracion(
      "MP_PAGOS_INACTIVOS",
      "Los pagos con Mercado Pago están desactivados (MP_PAGOS_ACTIVO).",
    );
  }
  // SITE_URL se pide aquí porque las URLs de retorno y de notificación salen de ella.
  const requeridas = ["MP_ACCESS_TOKEN", "MP_WEBHOOK_SECRET", "SITE_URL"];
  const faltantes = requeridas.filter((nombre) => !env[nombre]);
  if (faltantes.length > 0) {
    throw errorDeConfiguracion(
      "FALTAN_VARIABLES_MP",
      `Falta la variable de entorno: ${faltantes.join(", ")}.`,
    );
  }
  const siteUrl = (env.SITE_URL as string).replace(/\/+$/, "");
  if (!/^https?:\/\//.test(siteUrl)) {
    throw errorDeConfiguracion("MP_SITE_URL_INVALIDA", "SITE_URL debe empezar por https://.");
  }
  if (env.NODE_ENV === "production" && !siteUrl.startsWith("https://")) {
    throw errorDeConfiguracion(
      "MP_SITE_URL_SIN_HTTPS",
      "SITE_URL debe empezar por https:// en producción: Mercado Pago no devuelve ni notifica a direcciones sin cifrar.",
    );
  }
  return {
    accessToken: env.MP_ACCESS_TOKEN as string,
    webhookSecret: env.MP_WEBHOOK_SECRET as string,
    siteUrl,
  };
}
