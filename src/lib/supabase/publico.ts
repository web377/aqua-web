import "server-only";
import { createClient } from "@supabase/supabase-js";

// Usa la llave publicable, así que solo ve lo que permiten las políticas RLS
// (líneas activas, productos publicados y sus variantes). Nunca uses aquí la
// llave secreta.
export function crearClientePublico() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url) {
    throw new Error("Falta la variable de entorno NEXT_PUBLIC_SUPABASE_URL.");
  }
  if (!llave) {
    throw new Error(
      "Falta la variable de entorno NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }
  return createClient(url, llave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
