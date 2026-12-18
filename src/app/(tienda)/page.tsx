import type { Metadata } from "next";
import { banners } from "@content/banners";
import { business } from "@content/business";
import { datosDelNegocio, jsonLd } from "@/lib/datos-negocio";
import { CarruselBanners } from "@/components/inicio/CarruselBanners";
import { BeneficiosFranja } from "@/components/inicio/BeneficiosFranja";
import { LineasDeProducto } from "@/components/inicio/LineasDeProducto";
import { Portada } from "@/components/inicio/Portada";
import { SeccionInstagram } from "@/components/inicio/SeccionInstagram";
import { SeccionProductos } from "@/components/inicio/SeccionProductos";
import { ServicioDePiscinas } from "@/components/inicio/ServicioDePiscinas";
import { TrayectoriaYVisitanos } from "@/components/inicio/TrayectoriaYVisitanos";
import {
  productosDestacados,
  productosRecienLlegados,
} from "@/lib/catalogo/inicio";
import { obtenerCatalogo } from "@/lib/catalogo/obtener-catalogo";
import { canonica } from "@/lib/seo/sitio";

export const metadata: Metadata = {
  alternates: canonica("/"),
  title: {
    absolute: "Aqua Suministros | Químicos, aseo y piscinas en Villavicencio",
  },
  description: `${business.tagline}. Compra en línea y recibe en Villavicencio.`,
};

export default async function Inicio() {
  // Una sola lectura del catálogo (ya en caché); conteos y listas se calculan aquí.
  const { lineas, productos } = await obtenerCatalogo();

  return (
    <main id="contenido" className="flex-1 overflow-x-clip">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(datosDelNegocio()) }}
      />
      {/* Arriba de todo; la Portada (con el h1) sigue debajo siempre. */}
      {banners.length > 0 && <CarruselBanners banners={banners} />}
      <Portada lineas={lineas} productos={productos} />
      <BeneficiosFranja />
      <SeccionProductos
        id="destacados"
        titulo="Productos destacados"
        productos={productosDestacados(productos)}
        verTodosHref="/catalogo"
      />
      <LineasDeProducto lineas={lineas} productos={productos} />
      <SeccionProductos
        id="recien-llegados"
        entradas={["izquierda", "derecha"]}
        titulo="Recién llegados a la tienda en línea"
        productos={productosRecienLlegados(productos)}
      />
      <ServicioDePiscinas productos={productos} />
      <TrayectoriaYVisitanos />
      <SeccionInstagram />
    </main>
  );
}
