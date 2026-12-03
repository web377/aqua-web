import Link from "next/link";

// 404 dentro del panel (por ejemplo, un pedido que no existe): conserva el menú
// y no lleva el encabezado ni el pie de la tienda.
export default function NoEncontradoPanel() {
  return (
    <div className="flex flex-col items-start gap-4 py-8">
      <h1 className="text-2xl font-bold text-primary">
        No encontramos esta página o pedido.
      </h1>
      <Link
        href="/admin/pedidos"
        className="pulsable inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
      >
        Ir a pedidos
      </Link>
    </div>
  );
}
