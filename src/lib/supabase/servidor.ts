import "server-only";
import { createClient } from "@supabase/supabase-js";

// ATENCIÓN: usa la llave secreta (service_role), que SALTA RLS y tiene acceso a
// todo. Solo se usa en código de servidor (rutas y acciones), nunca en un
// componente de cliente ni con valores del navegador sin validar.
// Para leer el catálogo público usa crearClientePublico().
export function crearClienteServidor() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.SUPABASE_SECRET_KEY;
  if (!url) {
    throw new Error("Falta la variable de entorno NEXT_PUBLIC_SUPABASE_URL.");
  }
  if (!llave) {
    throw new Error("Falta la variable de entorno SUPABASE_SECRET_KEY.");
  }
  return createClient(url, llave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
