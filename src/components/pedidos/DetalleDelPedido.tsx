// Lo que se muestra de un pedido, en la consulta y en la cuenta. No incluye
// dirección, documento ni teléfono.
import type { ResumenPedido } from "@/lib/pedidos/consulta";

export function DetalleDelPedido({ pedido }: { pedido: ResumenPedido }) {
  return (
    <>
    <p className="mt-2 text-lg font-semibold text-ink">{pedido.estado}</p>
    {pedido.nota && (
      <p className="mt-1 whitespace-pre-line break-words">Guía o nota: {pedido.nota}</p>
    )}

    <dl className="mt-4 grid gap-3 sm:grid-cols-2">
      <div>
        <dt className="text-sm text-gray-text">Fecha</dt>
        <dd className="tabular-nums">{pedido.fecha}</dd>
      </div>
      <div>
        <dt className="text-sm text-gray-text">Método de entrega</dt>
        <dd>{pedido.metodo}</dd>
      </div>
    </dl>

    <h3 className="mt-4 font-semibold text-ink">Productos</h3>
    <ul className="mt-1 divide-y divide-gray-line">
      {pedido.productos.map((p, i) => (
        <li key={i} className="py-2 tabular-nums">
          {p.cantidad} × {p.descripcion}
        </li>
      ))}
    </ul>

    {pedido.flete && (
      <p className="flex justify-between gap-4 border-t border-gray-line py-2">
        <span>Domicilio</span>
        <span>{pedido.flete}</span>
      </p>
    )}

    <p className="mt-2 flex justify-between gap-4 border-t border-gray-line pt-3 text-lg font-bold text-primary">
      <span>Total</span>
      <span className="tabular-nums">{pedido.total}</span>
    </p>
    </>
  );
}
