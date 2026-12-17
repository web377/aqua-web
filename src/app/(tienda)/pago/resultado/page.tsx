import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultadoPago } from "@/components/pago/ResultadoPago";

export const metadata: Metadata = {
  title: "Resultado del pago",
  robots: { index: false, follow: false },
};

export default function PaginaResultadoPago() {
  return (
    <main id="contenido" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      {/* useSearchParams exige Suspense con Cache Components. */}
      <Suspense
        fallback={
          <p role="status" className="py-16 text-center text-gray-text">
            Cargando…
          </p>
        }
      >
        <ResultadoPago />
      </Suspense>
    </main>
  );
}
