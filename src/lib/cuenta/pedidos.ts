// Qué pedidos son de un cliente. Puro, para poder probarlo; la misma regla está en
// la función pedidos_de_cliente de la base.

export type Cliente = {
  id: string;
  /** Correo de la sesión solo si está verificado; si no, null. */
  correoVerificado: string | null;
};

export function clienteDeUsuario(usuario: {
  id: string;
  email?: string;
  email_confirmed_at?: string;
}): Cliente {
  const correo = usuario.email?.trim().toLowerCase();
  return {
    id: usuario.id,
    correoVerificado: correo && usuario.email_confirmed_at ? correo : null,
  };
}

/**
 * Los de su cuenta, y los de invitado hechos con su correo verificado. Un pedido
 * de otra cuenta no se muestra aunque lleve el mismo correo.
 */
export function esPedidoDelCliente(
  pedido: { user_id: string | null; email: string },
  cliente: Cliente,
): boolean {
  if (pedido.user_id !== null) return pedido.user_id === cliente.id;
  return (
    cliente.correoVerificado !== null &&
    pedido.email.trim().toLowerCase() === cliente.correoVerificado
  );
}
