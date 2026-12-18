import { MarcoTienda } from "@/components/layout/MarcoTienda";
import { ProveedorMotion } from "@/components/motion/ProveedorMotion";

export default function LayoutTienda({ children }: { children: React.ReactNode }) {
  return (
    <ProveedorMotion>
      <MarcoTienda>{children}</MarcoTienda>
    </ProveedorMotion>
  );
}
