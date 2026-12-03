import Link from "next/link";
import { requerirCliente } from "@/lib/cuenta/acceso";
import { pedidosDeCliente } from "@/lib/cuenta/datos";
import { clienteDeUsuario } from "@/lib/cuenta/pedidos";

export const instant = false;

export default async function PaginaMisPedidos() {
  const usuario = await requerirCliente();
  const pedidos = await pedidosDeCliente(clienteDeUsuario(usuario));

  return (
    <>
      <h1 className="mb-4 text-3xl font-bold text-primary">Mis pedidos</h1>
      {pedidos.length === 0 ? (
        <>
          <p>Todavía no tienes pedidos.</p>
          <Link
            href="/catalogo"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
          >
            Ver productos
          </Link>
        </>
      ) : (
        <ul className="space-y-3">
          {pedidos.map((p) => (
            <li key={p.numero}>
              <Link
                href={`/cuenta/pedidos/${p.numero}`}
                prefetch={false}
                className="block rounded-lg border border-gray-line bg-white p-4 hover:border-primary"
              >
                <span className="flex flex-wrap justify-between gap-2 font-bold tabular-nums text-primary">
                  <span>{p.numero}</span>
                  <span>{p.total}</span>
                </span>
                <span className="mt-1 block text-ink">{p.estado}</span>
                <span className="block text-sm tabular-nums text-gray-text">{p.fecha}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
