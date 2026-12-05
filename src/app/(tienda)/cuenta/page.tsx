import Link from "next/link";
import { Package } from "lucide-react";
import { retraso } from "@/components/inicio/estilos";
import { EstadoVacio, botonVacio } from "@/components/ui/EstadoVacio";
import { requerirCliente } from "@/lib/cuenta/acceso";
import { pedidosDeCliente } from "@/lib/cuenta/datos";
import { clienteDeUsuario } from "@/lib/cuenta/pedidos";

export const instant = false;

export default async function PaginaMisPedidos() {
  const usuario = await requerirCliente();
  const pedidos = await pedidosDeCliente(clienteDeUsuario(usuario));

  return (
    <>
      <h1 className="acento mb-6 text-3xl font-bold text-primary">Mis pedidos</h1>
      {pedidos.length === 0 ? (
        <EstadoVacio
          Icono={Package}
          mensaje="Todavía no tienes pedidos."
          detalle="Cuando hagas uno, aquí verás en qué va."
        >
          <Link href="/catalogo" className={botonVacio}>
            Ver productos
          </Link>
        </EstadoVacio>
      ) : (
        <ul className="space-y-3">
          {pedidos.map((p, i) => (
            <li key={p.numero} data-revelar style={retraso(i)}>
              <Link
                href={`/cuenta/pedidos/${p.numero}`}
                className="pulsable block rounded-2xl border border-gray-line bg-white p-4 hover:border-primary"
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
