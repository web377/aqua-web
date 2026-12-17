// Dirección de pago que devuelve el servidor: antes de mandar al comprador allí
// se comprueba que sea https y de Mercado Pago Colombia. Sin dependencias del
// servidor: la usa el formulario del checkout.

const DOMINIO = "mercadopago.com.co";

/** La URL ya validada, o null si no es https o no es de mercadopago.com.co. */
export function urlDePagoValida(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    return null;
  }
  const dominioOk = url.hostname === DOMINIO || url.hostname.endsWith(`.${DOMINIO}`);
  // Sin puerto ni credenciales: una dirección de pago normal no los lleva.
  if (url.protocol !== "https:" || !dominioOk || url.port !== "" || url.username || url.password) {
    return null;
  }
  return url.href;
}
