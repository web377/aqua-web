import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, MapPin, MessageCircle } from "lucide-react";
import { AccionesPedido } from "@/components/admin/AccionesPedido";
import { BloqueRibi } from "@/components/admin/BloqueRibi";
import { BotonCopiar } from "@/components/admin/BotonCopiar";
import { BotonActualizar } from "@/components/admin/BotonActualizar";
import { ChipEstado } from "@/components/admin/ChipEstado";
import { requerirAdmin } from "@/lib/admin/acceso";
import {
  CHIPS,
  ETIQUETAS_METODO,
  accionesPermitidas,
  estadoVisibleEnPanel,
  medioDePago,
  textoDomicilio,
  textoEstadoMp,
  textoMotivoCancelacion,
  tiempoRestante,
} from "@/lib/admin/estado-pedido";
import { obtenerPedido } from "@/lib/admin/pedidos";
import { nombreDeZona } from "@/lib/domicilio/zonas";
import { formatCOP, formatFechaHora } from "@/lib/format";
import { REGIMENES } from "@/lib/pedidos/validar-entrada";
import { envioActivo } from "@/lib/ribi/config";
import { leerRibiDePedido, revisarInterrumpidos } from "@/lib/ribi/envio-pedido";

export const metadata: Metadata = { title: "Detalle del pedido · Panel" };

export const instant = false;

const tarjeta =
  "rounded-2xl border border-gray-line bg-white p-5 shadow-suave";
const tituloTarjeta = "acento mb-4 text-lg font-bold text-primary";
const enlace =
  "inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-2 hover:no-underline";

export default async function PaginaDetallePedido({
  params,
}: PageProps<"/admin/pedidos/[numero]">) {
  await requerirAdmin();
  const { numero } = await params;
  const pedido = await obtenerPedido(numero);
  if (!pedido) notFound();
  await revisarInterrumpidos();
  const ribi = await leerRibiDePedido(pedido.numero);

  const ahora = new Date();
  const estado = estadoVisibleEnPanel(pedido, ahora);
  const conMercadoPago = pedido.mp_order_id !== null;
  const estadoMp = textoEstadoMp(pedido.mp_estado);
  const motivoCancelacion = textoMotivoCancelacion(pedido.cancelado_motivo);
  const restante =
    estado === "pendiente_pago" ? tiempoRestante(pedido.vence_en, ahora) : null;
  // El mensaje no lleva nombre ni otros datos: solo el número del pedido.
  const mensaje = `Hola, te escribimos de Aqua Suministros por tu pedido ${pedido.numero}.`;
  const whatsapp = `https://wa.me/57${pedido.telefono.replace(/\D/g, "")}?text=${encodeURIComponent(mensaje)}`;

  return (
    <>
      <Link href="/admin/pedidos" className={enlace}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver a pedidos
      </Link>
      <header className="mb-6 mt-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="acento text-2xl font-bold tracking-tight text-primary md:text-3xl">
            Pedido {pedido.numero}
          </h1>
          <ChipEstado estado={estado} />
          {restante && <span className="font-semibold text-amber-800">{restante}</span>}
          <div className="sm:ml-auto">
            <BotonActualizar />
          </div>
        </div>
        <p className="mt-1 text-sm text-gray-text">
          Creado el {formatFechaHora(pedido.creado_en)}
        </p>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="titulo-productos" data-revelar className={tarjeta}>
            <h2 id="titulo-productos" className={tituloTarjeta}>
              Productos
            </h2>
            <ul className="divide-y divide-gray-line border-y border-gray-line">
              {pedido.pedido_items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{item.nombre_producto}</p>
                    <p className="text-sm text-gray-text">
                      {[item.presentacion, item.aroma].filter(Boolean).join(" · ")}
                    </p>
                    <p className="text-sm text-gray-text">Código Ribisoft: {item.codigo_ribi}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-sm text-gray-text">
                      {item.cantidad} × {formatCOP(item.precio_unitario_cop)}
                    </p>
                    <p className="font-bold">
                      <span className="sr-only">Subtotal: </span>
                      {formatCOP(item.subtotal_cop)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="ml-auto mt-4 max-w-xs space-y-2 tabular-nums">
              <div className="flex justify-between gap-4">
                <dt>Subtotal</dt>
                <dd className="font-semibold">{formatCOP(pedido.subtotal_cop)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>Domicilio</dt>
                <dd className="font-semibold">
                  {textoDomicilio(pedido.metodo_entrega, pedido.domicilio_cop)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-gray-line pt-2">
                <dt className="font-bold">Total</dt>
                <dd className="text-xl font-bold text-primary">{formatCOP(pedido.total_cop)}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="titulo-pago" data-revelar className={tarjeta}>
            <h2 id="titulo-pago" className={tituloTarjeta}>
              Pago
            </h2>
            <dl className="space-y-2">
              <div className="flex flex-wrap justify-between gap-x-4">
                <dt className="text-gray-text">Medio</dt>
                <dd className="font-semibold">{medioDePago(pedido)}</dd>
              </div>
              {pedido.mp_order_id && (
                <div>
                  <dt className="text-gray-text">Id de la order de Mercado Pago</dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-3">
                    <span className="break-all font-mono text-sm font-semibold">
                      {pedido.mp_order_id}
                    </span>
                    <BotonCopiar
                      texto={pedido.mp_order_id}
                      etiqueta="Copiar el id de la order de Mercado Pago"
                    />
                  </dd>
                </div>
              )}
              {estadoMp && (
                <div className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-gray-text">Estado en Mercado Pago</dt>
                  <dd className="font-semibold">{estadoMp}</dd>
                </div>
              )}
              {motivoCancelacion && (
                <div className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-gray-text">Motivo de la cancelación</dt>
                  <dd className="font-semibold">{motivoCancelacion}</dd>
                </div>
              )}
            </dl>
          </section>

          <section aria-labelledby="titulo-historial" data-revelar className={tarjeta}>
            <h2 id="titulo-historial" className={tituloTarjeta}>
              Historial
            </h2>
            {pedido.pedido_eventos.length === 0 ? (
              <p className="text-gray-text">Este pedido todavía no tiene movimientos.</p>
            ) : (
              <ol className="space-y-3">
                {pedido.pedido_eventos.map((evento) => (
                  <li key={evento.id} className="border-l-4 border-primary/30 pl-3">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {evento.estado_anterior
                        ? `${CHIPS[evento.estado_anterior].texto} → `
                        : "Creado → "}
                      <ChipEstado estado={evento.estado_nuevo} />
                    </p>
                    <p className="break-words text-sm text-gray-text">
                      {evento.actor} · {formatFechaHora(evento.creado_en)}
                    </p>
                    {evento.nota && <p className="text-sm">{evento.nota}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section aria-labelledby="titulo-comprador" data-revelar className={tarjeta}>
            <h2 id="titulo-comprador" className={tituloTarjeta}>
              Comprador
            </h2>
            <p className="font-semibold">{pedido.nombre}</p>
            <p className="tabular-nums text-gray-text">
              {pedido.tipo_documento} {pedido.numero_documento}
            </p>
            {pedido.tipo_documento === "NIT" && pedido.regimen && (
              <p className="text-gray-text">
                Régimen tributario:{" "}
                {REGIMENES.find((r) => r.codigo === pedido.regimen)?.nombre} ({pedido.regimen})
              </p>
            )}
            <a href={`mailto:${pedido.email}`} className={`${enlace} break-all`}>
              <Mail aria-hidden="true" className="size-4 shrink-0" />
              {pedido.email}
            </a>
            <p className="mb-3 tabular-nums">Celular: {pedido.telefono}</p>
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="pulsable inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
            >
              <MessageCircle aria-hidden="true" className="size-5" />
              Escribir por WhatsApp
              <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          </section>

          <section aria-labelledby="titulo-entrega" data-revelar className={tarjeta}>
            <h2 id="titulo-entrega" className={tituloTarjeta}>
              Entrega
            </h2>
            <p className="font-semibold">{ETIQUETAS_METODO[pedido.metodo_entrega]}</p>
            {pedido.ciudad && (
              <p>{[pedido.ciudad, pedido.departamento].filter(Boolean).join(", ")}</p>
            )}
            {pedido.direccion && <p>{pedido.direccion}</p>}
            {pedido.indicaciones && (
              <p className="mt-2 text-sm text-gray-text">
                Indicaciones: {pedido.indicaciones}
              </p>
            )}
            {pedido.metodo_entrega === "domicilio" && (
              <p className="mt-2">
                Zona: {pedido.zona ? nombreDeZona(pedido.zona) : "fuera de las zonas"}
              </p>
            )}
            {pedido.latitud !== null && pedido.longitud !== null && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${pedido.latitud},${pedido.longitud}`}
                target="_blank"
                rel="noopener noreferrer"
                className={enlace}
              >
                <MapPin aria-hidden="true" className="size-4 shrink-0" />
                Abrir en Google Maps
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            )}
          </section>

          {/* La key evita que un aviso pase de un pedido a otro. */}
          <AccionesPedido
            key={pedido.numero}
            numero={pedido.numero}
            acciones={accionesPermitidas(estado, pedido.metodo_entrega, conMercadoPago)}
            avisoReembolso={conMercadoPago && pedido.estado === "pendiente_pago"}
          />

          <BloqueRibi
            key={`ribi-${pedido.numero}`}
            numero={pedido.numero}
            ribi={ribi}
            activo={envioActivo(process.env)}
          />
        </div>
      </div>
    </>
  );
}
