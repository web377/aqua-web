import { Analitica } from "@/components/analitica/Analitica";
import { CarritoLateral } from "@/components/carrito/CarritoLateral";
import { ActivarRevelado } from "@/components/inicio/ActivarRevelado";
import { AnnouncementBar } from "./AnnouncementBar";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { pagosEnLineaActivos } from "@/lib/pagos/mercadopago/config";

// Lo que rodea a las páginas públicas. Lo usan el layout de (tienda) y el 404
// raíz; el panel de administración no lo lleva.
export function MarcoTienda({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AnnouncementBar />
      <Header />
      {children}
      <Footer />
      {/* El carrito avisa el mínimo de pago en línea solo si Mercado Pago está activo. */}
      <CarritoLateral pagoEnLinea={pagosEnLineaActivos()} />
      <ActivarRevelado />
      <Analitica />
    </>
  );
}
