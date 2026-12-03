import Link from "next/link";
import { notFound } from "next/navigation";
import { DetalleDelPedido } from "@/components/pedidos/DetalleDelPedido";
import { esNumeroDePedido } from "@/lib/admin/estado-pedido";
import { requerirCliente } from "@/lib/cuenta/acceso";
import { pedidosDeCliente } from "@/lib/cuenta/datos";
import { clienteDeUsuario } from "@/lib/cuenta/pedidos";

export const instant = false;

export default async function PaginaMiPedido({
  params,
}: PageProps<"/cuenta/pedidos/[numero]">) {
  const usuario = await requerirCliente();
  const { numero } = await params;
  if (!esNumeroDePedido(numero)) notFound();
  // Un pedido de otra persona responde igual que uno que no existe.
  const [pedido] = await pedidosDeCliente(clienteDeUsuario(usuario), numero);
  if (!pedido) notFound();

  return (
    <>
      <Link
        href="/cuenta"
        prefetch={false}
        className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
      >
        Volver a mis pedidos
      </Link>
      <section className="mt-2 rounded-lg border border-gray-line bg-white p-4 sm:p-6">
        <h1 className="text-2xl font-bold tabular-nums text-primary">Pedido {pedido.numero}</h1>
        <DetalleDelPedido pedido={pedido} />
      </section>
    </>
  );
}
