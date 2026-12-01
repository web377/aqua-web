import {
  Brush,
  Car,
  Droplets,
  FlaskConical,
  Flower2,
  SprayCan,
  Waves,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const ICONOS_LINEA: Record<string, LucideIcon> = {
  "piscinas-y-accesorios": Waves,
  "aseo-hogar-e-institucional": SprayCan,
  "implementos-de-aseo": Brush,
  "aromas-y-esencias": Flower2,
  "quimicos-y-materias-primas": FlaskConical,
  "cuidado-automotriz": Car,
  "cuidado-personal": Droplets,
};

/** Ícono de reserva para una línea sin ícono asignado. */
export const ICONO_POR_DEFECTO: LucideIcon = Droplets;

/** Ícono decorativo de la línea; una gota si la línea no tiene uno asignado. */
export function iconoDeLinea(slug: string): LucideIcon {
  return ICONOS_LINEA[slug] ?? ICONO_POR_DEFECTO;
}
