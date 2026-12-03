// URL pública de una foto. Sirve en servidor y navegador: la variable
// NEXT_PUBLIC_ se incluye al compilar.

/** null si el producto no tiene foto (se muestra el marcador). */
export function urlFoto(ruta: string | null): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!ruta || !base) return null;
  const codificada = ruta.split("/").map(encodeURIComponent).join("/");
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/productos/${codificada}`;
}
