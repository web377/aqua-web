// Variables de entorno de la integración con Ribi. Funciones puras: reciben el
// entorno para poder probarlas.

import type { ConfigRibi } from "./cliente.ts";

type Entorno = Record<string, string | undefined>;

// El código es lo que queda guardado y lo que muestra el panel.
const errorDeConfiguracion = (code: string, mensaje: string) =>
  Object.assign(new Error(mensaje), { code });

export type ParametrosRibi = {
  listaPrecio: number;
  bodega: string;
  vendedor: string;
  refDomicilio: string;
  /** Pendiente con Ribi: null mientras no se defina. */
  centroCosto: string | null;
  /** Pendiente con Ribi: null mientras no se defina. */
  valorIncluyeIva: boolean | null;
};

export function leerConexion(env: Entorno): ConfigRibi {
  const requeridas = ["RIBI_API_URL", "RIBI_API_KEY", "RIBI_USER", "RIBI_PASSWORD"];
  const faltantes = requeridas.filter((nombre) => !env[nombre]);
  if (faltantes.length > 0) {
    throw errorDeConfiguracion(
      "FALTAN_VARIABLES_RIBI",
      `Falta la variable de entorno: ${faltantes.join(", ")}.`,
    );
  }
  const url = env.RIBI_API_URL as string;
  if (env.NODE_ENV === "production" && !url.startsWith("https://")) {
    throw errorDeConfiguracion(
      "RIBI_URL_SIN_HTTPS",
      "RIBI_API_URL debe empezar por https:// en producción: por http viajarían sin cifrar la llave, la contraseña y los datos de los clientes.",
    );
  }
  return {
    url,
    usuario: env.RIBI_USER as string,
    clave: env.RIBI_PASSWORD as string,
    apiKey: env.RIBI_API_KEY as string,
  };
}

export function leerParametros(env: Entorno): ParametrosRibi {
  const lista = env.RIBI_LISTA_PRECIO || "1";
  if (!/^[1-5]$/.test(lista)) {
    throw new Error("RIBI_LISTA_PRECIO debe ser un entero de 1 a 5.");
  }
  const incluye = env.RIBI_VALOR_INCLUYE_IVA;
  return {
    listaPrecio: Number(lista),
    bodega: env.RIBI_BODEGA || "2",
    vendedor: env.RIBI_VENDEDOR || "7",
    refDomicilio: env.RIBI_REF_DOMICILIO || "VR018",
    centroCosto: env.RIBI_CENTRO_COSTO || null,
    valorIncluyeIva: incluye === "true" ? true : incluye === "false" ? false : null,
  };
}

/** Solo "true" enciende el envío de pedidos. */
export function envioActivo(env: Entorno): boolean {
  return env.RIBI_ENVIO_ACTIVO === "true";
}
