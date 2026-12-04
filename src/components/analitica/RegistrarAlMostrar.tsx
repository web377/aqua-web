"use client";

// Envía un evento una vez al aparecer en pantalla.
import { useEffect, useState } from "react";
import {
  registrarEvento,
  type NombreEvento,
  type ProductoDeEvento,
} from "@/lib/analitica/eventos";

export function RegistrarAlMostrar({
  nombre,
  productos,
}: {
  nombre: NombreEvento;
  productos: ProductoDeEvento[];
}) {
  // Lo del momento en que se montó: los cambios posteriores no son otro evento.
  const [inicial] = useState(() => ({ nombre, productos }));
  useEffect(() => registrarEvento(inicial.nombre, inicial.productos), [inicial]);
  return null;
}
