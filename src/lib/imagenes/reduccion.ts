// Medidas de la reducción que hace el navegador antes de enviar una foto. Sin
// dependencias: lo importan el componente, la acción del servidor y las pruebas.

export const LADO_ENVIO = 1600;
export const CALIDAD_ENVIO = 0.85;
// bodySizeLimit es 2 MB para toda la petición: se deja margen para los campos y
// separadores del formulario.
export const MAXIMO_BYTES_FOTO = 1900 * 1024;

/** Tamaño final: el lado mayor no pasa de LADO_ENVIO y nunca se agranda. */
export function medidasReducidas(
  ancho: number,
  alto: number,
): { ancho: number; alto: number } {
  const escala = Math.min(1, LADO_ENVIO / Math.max(ancho, alto));
  return {
    ancho: Math.max(1, Math.round(ancho * escala)),
    alto: Math.max(1, Math.round(alto * escala)),
  };
}
