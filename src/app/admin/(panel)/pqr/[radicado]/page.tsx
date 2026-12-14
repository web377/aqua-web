import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AccionesPqr } from "@/components/admin/AccionesPqr";
import { ChipPqr } from "@/components/admin/ChipPqr";
import { requerirAdmin } from "@/lib/admin/acceso";
import { accionesPqr } from "@/lib/admin/estado-pqr";
import { obtenerPqr } from "@/lib/admin/pqr";
import { formatFechaHora } from "@/lib/format";
import { TIPOS_PQR } from "@/lib/pqr/validar-entrada";

export const metadata: Metadata = { title: "Detalle de la PQR · Panel" };

export const instant = false;

const tarjeta = "rounded-2xl border border-gray-line bg-white p-5 shadow-suave";
const tituloTarjeta = "acento mb-4 text-lg font-bold text-primary";
const enlace =
  "inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-2 hover:no-underline";

export default async function PaginaDetallePqr({
  params,
}: PageProps<"/admin/pqr/[radicado]">) {
  await requerirAdmin();
  const { radicado } = await params;
  const pqr = await obtenerPqr(radicado);
  if (!pqr) notFound();

  return (
    <>
      <Link href="/admin/pqr" className={enlace}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        Volver a PQR
      </Link>
      <header className="mb-6 mt-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="acento text-2xl font-bold tracking-tight text-primary md:text-3xl">
            {TIPOS_PQR[pqr.tipo]} {pqr.radicado}
          </h1>
          <ChipPqr estado={pqr.estado} />
        </div>
        <p className="mt-1 text-sm text-gray-text">
          Recibida el {formatFechaHora(pqr.creado_en)}
        </p>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="titulo-mensaje" data-revelar className={tarjeta}>
            <h2 id="titulo-mensaje" className={tituloTarjeta}>
              Mensaje
            </h2>
            <p className="whitespace-pre-line wrap-anywhere">{pqr.mensaje}</p>
          </section>

          {pqr.respuesta && (
            <section aria-labelledby="titulo-respuesta" data-revelar className={tarjeta}>
              <h2 id="titulo-respuesta" className={tituloTarjeta}>
                Respuesta
              </h2>
              <p className="whitespace-pre-line wrap-anywhere">{pqr.respuesta}</p>
              <p className="mt-3 break-words text-sm text-gray-text">
                {pqr.respondida_por} ·{" "}
                {pqr.respondida_en && formatFechaHora(pqr.respondida_en)}
              </p>
            </section>
          )}
        </div>

        <div className="space-y-6">
          <section aria-labelledby="titulo-solicitante" data-revelar className={tarjeta}>
            <h2 id="titulo-solicitante" className={tituloTarjeta}>
              Solicitante
            </h2>
            <p className="font-semibold">{pqr.nombre}</p>
            <p className="tabular-nums text-gray-text">
              {pqr.tipo_documento} {pqr.numero_documento}
            </p>
            <a href={`mailto:${pqr.email}`} className={`${enlace} break-all`}>
              {pqr.email}
            </a>
            <p className="tabular-nums">Celular: {pqr.telefono}</p>
            {pqr.numero_pedido && (
              <p className="mt-2">
                Pedido indicado:{" "}
                <Link href={`/admin/pedidos/${pqr.numero_pedido}`} className={enlace}>
                  {pqr.numero_pedido}
                </Link>
              </p>
            )}
            <p className="mt-2 text-sm text-gray-text">
              Autorizó el tratamiento de datos el{" "}
              {formatFechaHora(pqr.autorizacion_datos_en)}
            </p>
          </section>

          {/* La key evita que un aviso pase de una PQR a otra. */}
          <AccionesPqr
            key={pqr.radicado}
            radicado={pqr.radicado}
            acciones={accionesPqr(pqr.estado)}
          />
        </div>
      </div>
    </>
  );
}
