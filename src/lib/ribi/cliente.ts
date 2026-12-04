// Cliente de la API de Ribisoft. Solo servidor: la aplicación lo usa a través
// de ./servidor.ts. No importa "server-only" porque scripts/sincronizar-precios
// lo ejecuta Node directamente (por eso tampoco usa el alias @/ ni Next.js).
// No registra nunca cuerpos, credenciales, token ni datos personales.

import { ErrorRibi, extraerDatos, type Clasificacion } from "./envoltura.ts";

export type ConfigRibi = {
  url: string;
  usuario: string;
  clave: string;
  apiKey: string;
};

export type ClienteRibi = {
  /** Devuelve data (o el cuerpo, si la respuesta no trae envoltura). */
  get(
    ruta: string,
    params?: Record<string, string | number>,
    /** Nombre del endpoint para los logs, cuando la ruta lleva un documento. */
    etiqueta?: string,
  ): Promise<unknown>;
  post(ruta: string, cuerpo: unknown): Promise<unknown>;
  /** Usuario con el que quedó iniciada la sesión. */
  idUsuario(): Promise<string>;
};

export type OpcionesRibi = {
  ahora?: () => number;
  registrar?: (linea: string) => void;
};

export const TIMEOUT_MS = 15_000;
/** El token se deja de usar un minuto antes de que venza. */
const MARGEN_TOKEN_MS = 60_000;
const RUTA_LOGIN = "/api/Auth/login";
const CODIGOS_DEFINITIVOS = /^(VALIDATION|VALIDACION|BUSINESS_ERROR)/i;

type Metodo = "GET" | "POST";
type Respuesta = { status: number; cuerpo: unknown };
type Sesion = { token: string; vence: number; idUsuario: string };

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/** ¿Viene envuelta en success/code/message (o con mayúscula inicial)? */
function tieneEnvoltura(cuerpo: unknown): boolean {
  return (
    esObjeto(cuerpo) &&
    (typeof cuerpo.success === "boolean" || typeof cuerpo.Success === "boolean")
  );
}

function texto(cuerpo: unknown, nombre: string): string {
  if (!esObjeto(cuerpo)) return "";
  const mayuscula = nombre.charAt(0).toUpperCase() + nombre.slice(1);
  const valor = cuerpo[nombre] ?? cuerpo[mayuscula];
  return typeof valor === "string" ? valor : "";
}

function clasificar(status: number, code: string): Clasificacion {
  if (CODIGOS_DEFINITIVOS.test(code)) return "no_reintentable";
  return status >= 500 ? "reintentable" : "no_reintentable";
}

// Convierte la respuesta en datos o en un ErrorRibi clasificado.
function resolver(respuesta: Respuesta): unknown {
  const { status, cuerpo } = respuesta;
  const bien = status >= 200 && status < 300;
  if (bien && cuerpo === null) {
    throw new ErrorRibi(
      "RESPUESTA_INVALIDA",
      `Ribisoft respondió HTTP ${status} sin un cuerpo válido.`,
      [],
      "no_reintentable",
      status,
    );
  }
  if (bien && !tieneEnvoltura(cuerpo)) return cuerpo;
  if (bien) {
    try {
      return extraerDatos(cuerpo);
    } catch (error) {
      const e = error as ErrorRibi;
      throw new ErrorRibi(e.code, e.message, e.detalles, clasificar(status, e.code), status);
    }
  }
  // Los errores de validación de .NET traen "errors" por campo y ningún código.
  const code =
    texto(cuerpo, "code") ||
    (esObjeto(cuerpo) && esObjeto(cuerpo.errors) ? "VALIDACION" : `HTTP_${status}`);
  throw new ErrorRibi(
    code,
    texto(cuerpo, "message") || `Ribisoft respondió HTTP ${status}.`,
    [],
    clasificar(status, code),
    status,
  );
}

export function crearClienteRibi(
  config: ConfigRibi,
  opciones: OpcionesRibi = {},
): ClienteRibi {
  const base = config.url.replace(/\/+$/, "");
  const ahora = opciones.ahora ?? Date.now;
  const registrar = opciones.registrar ?? ((linea: string) => console.error(linea));
  let sesion: Sesion | null = null;
  let loginEnCurso: Promise<Sesion> | null = null;

  async function enviar(
    metodo: Metodo,
    ruta: string,
    envio: {
      token?: string;
      cuerpo?: unknown;
      params?: Record<string, string | number>;
    } = {},
  ): Promise<Respuesta> {
    const url = new URL(base + ruta);
    for (const [nombre, valor] of Object.entries(envio.params ?? {})) {
      url.searchParams.set(nombre, String(valor));
    }
    const cabeceras: Record<string, string> = {
      "X-Api-Key": config.apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (envio.token) cabeceras.Authorization = `Bearer ${envio.token}`;

    let status: number;
    let contenido: string;
    try {
      const respuesta = await fetch(url, {
        method: metodo,
        headers: cabeceras,
        body: envio.cuerpo === undefined ? undefined : JSON.stringify(envio.cuerpo),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
      status = respuesta.status;
      contenido = await respuesta.text();
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        // Un POST sin respuesta pudo haber guardado. El login no guarda nada.
        const ambiguo = metodo === "POST" && ruta !== RUTA_LOGIN;
        throw new ErrorRibi(
          "TIMEOUT",
          `Ribisoft no respondió en ${TIMEOUT_MS / 1000} segundos.`,
          [],
          ambiguo ? "ambiguo" : "reintentable",
        );
      }
      // Solo el código de red (por ejemplo ECONNREFUSED), nunca los encabezados.
      const causa = (error as { cause?: { code?: unknown } }).cause?.code;
      throw new ErrorRibi(
        "RED",
        `No se pudo conectar con Ribisoft${typeof causa === "string" ? ` (${causa})` : ""}.`,
        [],
        "reintentable",
      );
    }

    let cuerpo: unknown = null;
    try {
      cuerpo = JSON.parse(contenido);
    } catch {
      cuerpo = null;
    }
    return { status, cuerpo };
  }

  async function iniciarSesion(): Promise<Sesion> {
    const datos = resolver(
      await enviar("POST", RUTA_LOGIN, {
        cuerpo: { idUsuario: config.usuario, password: config.clave },
      }),
    );
    if (!esObjeto(datos) || typeof datos.token !== "string" || datos.token === "") {
      throw new ErrorRibi(
        "LOGIN_SIN_TOKEN",
        "El inicio de sesión en Ribisoft no devolvió un token.",
      );
    }
    const vence = Date.parse(String(datos.expiraEn ?? ""));
    sesion = {
      token: datos.token,
      // Sin fecha legible no se reutiliza.
      vence: Number.isNaN(vence) ? 0 : vence,
      idUsuario: typeof datos.idUsuario === "string" && datos.idUsuario
        ? datos.idUsuario
        : config.usuario,
    };
    return sesion;
  }

  // Si varias peticiones piden sesión a la vez, comparten un solo login.
  function asegurarSesion(): Promise<Sesion> {
    if (sesion && ahora() < sesion.vence - MARGEN_TOKEN_MS) {
      return Promise.resolve(sesion);
    }
    loginEnCurso ??= iniciarSesion().finally(() => {
      loginEnCurso = null;
    });
    return loginEnCurso;
  }

  async function pedir(
    metodo: Metodo,
    ruta: string,
    etiqueta: string,
    envio: { cuerpo?: unknown; params?: Record<string, string | number> },
  ): Promise<unknown> {
    try {
      const { token } = await asegurarSesion();
      let respuesta = await enviar(metodo, ruta, { ...envio, token });
      if (respuesta.status === 401) {
        // Un solo login nuevo y un solo reintento.
        if (sesion?.token === token) sesion = null;
        const nueva = await asegurarSesion();
        respuesta = await enviar(metodo, ruta, { ...envio, token: nueva.token });
      }
      return resolver(respuesta);
    } catch (error) {
      if (error instanceof ErrorRibi) {
        registrar(`[ribi] ${metodo} ${etiqueta} ${error.code} ${error.clasificacion}`);
      }
      throw error;
    }
  }

  return {
    get: (ruta, params, etiqueta) => pedir("GET", ruta, etiqueta ?? ruta, { params }),
    post: (ruta, cuerpo) => pedir("POST", ruta, ruta, { cuerpo }),
    idUsuario: async () => (await asegurarSesion()).idUsuario,
  };
}
