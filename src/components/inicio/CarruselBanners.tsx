"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Banner } from "@content/banners";

const botonFlecha =
  "absolute top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-primary shadow-md";

// Carrusel sin avance automático y sin animaciones: cambiar de banner es un
// cambio instantáneo, así que prefers-reduced-motion no tiene nada que quitar.
export function CarruselBanners({ banners }: { banners: Banner[] }) {
  const [actual, setActual] = useState(0);
  const total = banners.length;
  const ir = (indice: number) => setActual((indice + total) % total);

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Banners principales"
      className="relative"
    >
      {/* No hay avance automático: los cambios los pide la persona, por eso "polite". */}
      <div aria-live="polite">
        {banners.map((banner, i) => (
          <div
            key={banner.id}
            role="group"
            aria-roledescription="diapositiva"
            aria-label={`${i + 1} de ${total}: ${banner.title}`}
            hidden={i !== actual}
            className="relative"
          >
            <Image
              src={banner.desktop.src}
              width={banner.desktop.width}
              height={banner.desktop.height}
              alt={banner.alt}
              sizes="100vw"
              priority={i === 0}
              className="hidden h-auto w-full md:block"
            />
            <Image
              src={banner.mobile.src}
              width={banner.mobile.width}
              height={banner.mobile.height}
              alt={banner.alt}
              sizes="100vw"
              priority={i === 0}
              className="block h-auto w-full md:hidden"
            />
            {banner.cta && (
              <Link
                href={banner.cta.href}
                className="absolute bottom-4 left-4 inline-flex min-h-11 items-center rounded-md bg-white px-5 font-semibold text-primary shadow-md"
              >
                {banner.cta.label}
              </Link>
            )}
          </div>
        ))}
      </div>

      {total > 1 && (
        <>
          <button
            type="button"
            aria-label="Banner anterior"
            onClick={() => ir(actual - 1)}
            className={`${botonFlecha} left-2`}
          >
            <ChevronLeft aria-hidden="true" className="size-6" />
          </button>
          <button
            type="button"
            aria-label="Banner siguiente"
            onClick={() => ir(actual + 1)}
            className={`${botonFlecha} right-2`}
          >
            <ChevronRight aria-hidden="true" className="size-6" />
          </button>
          <div className="flex justify-center bg-white">
            {banners.map((banner, i) => (
              <button
                key={banner.id}
                type="button"
                aria-label={`Ir al banner ${i + 1}`}
                aria-current={i === actual ? "true" : undefined}
                onClick={() => ir(i)}
                className="inline-flex size-11 items-center justify-center"
              >
                {/* Activo = punto lleno; inactivo = vacío: no depende solo del color. */}
                <span
                  aria-hidden="true"
                  className={`size-3 rounded-full border-2 border-primary ${
                    i === actual ? "bg-primary" : "bg-white"
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
