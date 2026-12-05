"use client";

// Esqueleto de Mi cuenta mientras se comprueba la sesión: encabezado, tarjetas
// de sección y el contenido de la sección que se pidió.
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import CargandoPedidos from "@/app/(tienda)/cuenta/loading";
import CargandoDatos from "@/app/(tienda)/cuenta/datos/loading";
import CargandoDirecciones from "@/app/(tienda)/cuenta/direcciones/loading";
import CargandoSeguridad from "@/app/(tienda)/cuenta/seguridad/loading";
import CargandoPedido from "@/app/(tienda)/cuenta/pedidos/[numero]/loading";
import { Hueso } from "@/components/ui/Esqueleto";

export function EsqueletoNav() {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 md:grid-cols-1">
      {[0, 1, 2, 3].map((i) => (
        <Hueso key={i} className="h-[6.125rem] rounded-2xl md:h-[4.125rem]" />
      ))}
    </div>
  );
}

function Seccion() {
  const ruta = usePathname();
  if (ruta === "/cuenta/datos") return <CargandoDatos />;
  if (ruta === "/cuenta/direcciones") return <CargandoDirecciones />;
  if (ruta === "/cuenta/seguridad") return <CargandoSeguridad />;
  if (ruta.startsWith("/cuenta/pedidos/")) return <CargandoPedido />;
  return <CargandoPedidos />;
}

export function EsqueletoCuenta() {
  return (
    <>
      <p className="text-sm font-semibold text-gray-text">Mi cuenta</p>
      <div aria-hidden="true" className="mb-6 flex h-6 items-center">
        <Hueso className="h-4 w-56" />
      </div>
      <div className="grid gap-8 md:grid-cols-[15rem_minmax(0,1fr)] md:items-start lg:gap-12">
        <EsqueletoNav />
        <div className="min-w-0">
          {/* usePathname exige Suspense en rutas con parámetros. */}
          <Suspense fallback={<CargandoPedidos />}>
            <Seccion />
          </Suspense>
        </div>
      </div>
    </>
  );
}
