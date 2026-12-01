// Cliente mínimo de la API de Ribisoft (solo GET autenticado).
// Este archivo también lo ejecuta Node directamente: sin alias @/ ni Next.js.
// No registra nunca el token, la clave ni la API key.

import { ErrorRibi, extraerDatos } from "./envoltura.ts";

export type ConfigRibi = {
  url: string;
  usuario: string;
  clave: string;
  apiKey: string;
};

export type ClienteRibi = {
  /** Devuelve el campo data de la respuesta. */
  get(
    ruta: string,
    params?: Record<string, string | number>,
  ): Promise<unknown>;
};

const TIMEOUT_MS = 20_000;

type Respuesta = { status: number; cuerpo: unknown };

export function crearClienteRibi(config: ConfigRibi): ClienteRibi {
  const base = config.url.replace(/\/+$/, "");
  let token: string | null = null;
  let loginEnCurso: Promise<string> | null = null;

  async function enviar(
    metodo: "GET" | "POST",
    ruta: string,
    opciones: {
      token?: string;
      cuerpo?: unknown;
      params?: Record<string, string | number>;
    } = {},
  ): Promise<Respuesta> {
    const url = new URL(base + ruta);
    for (const [nombre, valor] of Object.entries(opciones.params ?? {})) {
      url.searchParams.set(nombre, String(valor));
    }
    const cabeceras: Record<string, string> = {
      "X-Api-Key": config.apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (opciones.token) cabeceras.Authorization = `Bearer ${opciones.token}`;

    let status: number;
    let texto: string;
    try {
      const respuesta = await fetch(url, {
        method: metodo,
        headers: cabeceras,
        body:
          opciones.cuerpo === undefined
            ? undefined
            : JSON.stringify(opciones.cuerpo),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      status = respuesta.status;
      texto = await respuesta.text();
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new ErrorRibi(
          "TIMEOUT",
          `Ribisoft no respondió en ${TIMEOUT_MS / 1000} segundos.`,
        );
      }
      // Solo el código de red (por ejemplo ECONNREFUSED), nunca los encabezados.
      const causa = (error as { cause?: { code?: unknown } }).cause?.code;
      throw new ErrorRibi(
        "RED",
        `No se pudo conectar con Ribisoft${typeof causa === "string" ? ` (${causa})` : ""}.`,
      );
    }

    let cuerpo: unknown = null;
    try {
      cuerpo = JSON.parse(texto);
    } catch {
      cuerpo = null;
    }
    return { status, cuerpo };
  }

  // Convierte la respuesta en data o en un Error con code y message.
  function resolver<T>(respuesta: Respuesta): T {
    if (respuesta.cuerpo === null) {
      throw new ErrorRibi(
        `HTTP_${respuesta.status}`,
        `Ribisoft respondió HTTP ${respuesta.status} sin un cuerpo válido.`,
      );
    }
    const datos = extraerDatos<T>(respuesta.cuerpo);
    if (respuesta.status < 200 || respuesta.status >= 300) {
      throw new ErrorRibi(
        `HTTP_${respuesta.status}`,
        `Ribisoft respondió HTTP ${respuesta.status}.`,
      );
    }
    return datos;
  }

  async function iniciarSesion(): Promise<string> {
    const respuesta = await enviar("POST", "/api/Auth/login", {
      cuerpo: { idUsuario: config.usuario, password: config.clave },
    });
    const datos = resolver<{ token?: unknown } | null>(respuesta);
    if (!datos || typeof datos.token !== "string" || datos.token === "") {
      throw new ErrorRibi(
        "LOGIN_SIN_TOKEN",
        "El inicio de sesión en Ribisoft no devolvió un token.",
      );
    }
    token = datos.token;
    return token;
  }

  // Si varias peticiones piden sesión a la vez, comparten un solo login.
  function asegurarSesion(): Promise<string> {
    loginEnCurso ??= iniciarSesion().finally(() => {
      loginEnCurso = null;
    });
    return loginEnCurso;
  }

  return {
    async get(ruta, params) {
      const primero = token ?? (await asegurarSesion());
      let respuesta = await enviar("GET", ruta, { token: primero, params });
      if (respuesta.status === 401) {
        // Token vencido (dura 1 hora): un solo login nuevo y un solo reintento.
        token = null;
        const nuevo = await asegurarSesion();
        respuesta = await enviar("GET", ruta, { token: nuevo, params });
      }
      return resolver(respuesta);
    },
  };
}
