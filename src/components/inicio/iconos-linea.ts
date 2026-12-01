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

const ICONOS: Record<string, LucideIcon> = {
  "piscinas-y-accesorios": Waves,
  "aseo-hogar-e-institucional": SprayCan,
  "implementos-de-aseo": Brush,
  "aromas-y-esencias": Flower2,
  "quimicos-y-materias-primas": FlaskConical,
  "cuidado-automotriz": Car,
  "cuidado-personal": Droplets,
};

/** Ícono decorativo de la línea; una gota si la línea no tiene uno asignado. */
export function iconoDeLinea(slug: string): LucideIcon {
  return ICONOS[slug] ?? Droplets;
}
