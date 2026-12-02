// 404 de las URL que no existen: Next.js usa el not-found de la raíz, fuera del
// grupo (tienda), así que aquí se agrega el mismo marco de la tienda. El
// contenido es el de (tienda)/not-found.tsx.
import { MarcoTienda } from "@/components/layout/MarcoTienda";
import NotFoundTienda from "./(tienda)/not-found";

export { metadata } from "./(tienda)/not-found";

export default function NotFound() {
  return (
    <MarcoTienda>
      <NotFoundTienda />
    </MarcoTienda>
  );
}
