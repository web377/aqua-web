// Orden del ingreso al panel, sin Next ni Supabase para poder probarlo: primero
// Turnstile y solo si pasa se comprueban las credenciales.

export type ResultadoCredenciales = "ok" | "credenciales" | "sin_acceso";
export type ResultadoIngreso = ResultadoCredenciales | "verificacion";

// Un token de Turnstile no pasa de 2048 caracteres.
const MAXIMO_TOKEN = 2048;

export async function intentarIngreso(
  datos: { token: string; ip: string | null },
  pasos: {
    verificar: (token: string, ip: string | null) => Promise<boolean>;
    autenticar: () => Promise<ResultadoCredenciales>;
  },
): Promise<ResultadoIngreso> {
  const { token, ip } = datos;
  if (!token || token.length > MAXIMO_TOKEN) return "verificacion";
  if (!(await pasos.verificar(token, ip))) return "verificacion";
  return pasos.autenticar();
}
