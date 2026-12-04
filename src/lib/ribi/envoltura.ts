// Envoltura de las respuestas de la API de Ribisoft y su normalización.
// Este archivo también lo ejecuta Node directamente: sin alias @/ ni Next.js.

export type Envoltura<T = unknown> = {
  success: boolean;
  code: string;
  message: string;
  data: T;
  errors: unknown[];
  timestamp: string;
};

/** "ambiguo": no se sabe si Ribi alcanzó a guardar; nunca se reintenta solo. */
export type Clasificacion = "reintentable" | "no_reintentable" | "ambiguo";

/** Código de un envío que se quedó a medias: no se sabe si Ribi creó el pedido. */
export const INTERRUMPIDO = "INTERRUMPIDO";

/** Error de la API. Solo lleva código y mensaje: nunca el cuerpo enviado. */
export class ErrorRibi extends Error {
  readonly code: string;
  readonly detalles: string[];
  readonly clasificacion: Clasificacion;
  readonly status: number | null;

  constructor(
    code: string,
    message: string,
    detalles: string[] = [],
    clasificacion: Clasificacion = "no_reintentable",
    status: number | null = null,
  ) {
    super(message);
    this.name = "ErrorRibi";
    this.code = code;
    this.detalles = detalles;
    this.clasificacion = clasificacion;
    this.status = status;
  }
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

// La API a veces responde "Success" y a veces "success": se aceptan ambas.
function campo(cuerpo: Record<string, unknown>, nombre: string): unknown {
  const conMayuscula = nombre.charAt(0).toUpperCase() + nombre.slice(1);
  return nombre in cuerpo ? cuerpo[nombre] : cuerpo[conMayuscula];
}

function detallesDeTexto(errores: unknown[]): string[] {
  return errores.filter((e): e is string => typeof e === "string");
}

export function normalizarEnvoltura(cuerpo: unknown): Envoltura {
  if (!esObjeto(cuerpo)) {
    throw new ErrorRibi(
      "RESPUESTA_INVALIDA",
      "La respuesta de Ribisoft no tiene el formato esperado.",
    );
  }

  // Errores de validación de .NET: { title, status, errors: { campo: [mensajes] } }.
  const errores = cuerpo.errors;
  if (
    typeof cuerpo.title === "string" &&
    esObjeto(errores) &&
    campo(cuerpo, "success") === undefined
  ) {
    const detalles = Object.entries(errores).flatMap(([nombre, mensajes]) =>
      (Array.isArray(mensajes) ? mensajes : [mensajes]).map(
        (mensaje) => `${nombre}: ${String(mensaje)}`,
      ),
    );
    return {
      success: false,
      code: "VALIDACION",
      message:
        detalles.length > 0
          ? `${cuerpo.title} ${detalles.join("; ")}`
          : cuerpo.title,
      data: null,
      errors: detalles,
      timestamp: "",
    };
  }

  const success = campo(cuerpo, "success");
  if (typeof success !== "boolean") {
    throw new ErrorRibi(
      "RESPUESTA_INVALIDA",
      "La respuesta de Ribisoft no tiene el formato esperado.",
    );
  }
  const code = campo(cuerpo, "code");
  const message = campo(cuerpo, "message");
  const lista = campo(cuerpo, "errors");
  const timestamp = campo(cuerpo, "timestamp");
  return {
    success,
    code: typeof code === "string" ? code : "",
    message: typeof message === "string" ? message : "",
    data: campo(cuerpo, "data") ?? null,
    errors: Array.isArray(lista) ? lista : [],
    timestamp: typeof timestamp === "string" ? timestamp : "",
  };
}

/** Devuelve data si la respuesta fue exitosa; si no, lanza ErrorRibi. */
export function extraerDatos<T = unknown>(cuerpo: unknown): T {
  const envoltura = normalizarEnvoltura(cuerpo);
  if (!envoltura.success) {
    throw new ErrorRibi(
      envoltura.code || "ERROR_RIBI",
      envoltura.message || "Ribisoft respondió con un error.",
      detallesDeTexto(envoltura.errors),
    );
  }
  return envoltura.data as T;
}
