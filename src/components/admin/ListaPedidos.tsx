import Link from "next/link";
// Solo el tipo: pedidos.ts es de servidor y esta lista también se usa en el
// navegador (resultados de búsqueda).
import type { FilaPedido } from "@/lib/admin/pedidos";
import { ChipEstado } from "./ChipEstado";

const columna = "px-4 py-3 font-semibold text-gray-text";
const celda = "px-4 py-3 align-top";

// Tabla desde 768 px y tarjetas en celular. Toda la fila lleva al detalle: el
// enlace del número se estira sobre ella (after:inset-0).
export function ListaPedidos({ filas }: { filas: FilaPedido[] }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-2xl border border-gray-line bg-white shadow-suave md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-line">
            <tr>
              <th scope="col" className={columna}>Número</th>
              <th scope="col" className={columna}>Fecha y hora</th>
              <th scope="col" className={columna}>Cliente</th>
              <th scope="col" className={columna}>Entrega</th>
              <th scope="col" className={`${columna} text-right`}>Total</th>
              <th scope="col" className={columna}>Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-line">
            {filas.map((p) => (
              <tr key={p.numero} className="relative hover:bg-neutral">
                <td className={celda}>
                  <Link
                    href={`/admin/pedidos/${p.numero}`}
                    className="inline-flex min-h-11 items-center whitespace-nowrap font-semibold text-primary underline underline-offset-2 after:absolute after:inset-0"
                  >
                    {p.numero}
                  </Link>
                </td>
                <td className={`${celda} tabular-nums`}>{p.fecha}</td>
                <td className={celda}>
                  <span className="block font-semibold">{p.nombre}</span>
                  <span className="block tabular-nums text-gray-text">{p.documento}</span>
                </td>
                <td className={celda}>{p.metodo}</td>
                <td className={`${celda} whitespace-nowrap text-right font-semibold tabular-nums`}>
                  {p.total}
                </td>
                <td className={celda}>
                  <ChipEstado estado={p.estado} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {filas.map((p) => (
          <li key={p.numero}>
            <Link
              href={`/admin/pedidos/${p.numero}`}
              className="pulsable block rounded-2xl border border-gray-line bg-white p-4 shadow-suave"
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-primary">{p.numero}</span>
                <ChipEstado estado={p.estado} />
              </span>
              <span className="mt-2 block font-semibold">{p.nombre}</span>
              <span className="block text-sm tabular-nums text-gray-text">{p.documento}</span>
              <span className="mt-2 flex items-end justify-between gap-2">
                <span className="text-sm text-gray-text">
                  {p.metodo}
                  <span className="block tabular-nums">{p.fecha}</span>
                </span>
                <span className="font-bold tabular-nums">{p.total}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
