"use client";

import { eliminarCuenta } from "@/app/(tienda)/cuenta/acciones";
import { DialogoConfirmacion } from "./DialogoConfirmacion";

export function EliminarCuenta() {
  return (
    <section aria-labelledby="titulo-eliminar" className="mt-8 border-t border-gray-line pt-6">
      <h2 id="titulo-eliminar" className="mb-2 text-xl font-bold text-primary">
        Eliminar cuenta
      </h2>
      <p className="mb-3">
        Se borran tu cuenta, tus datos y tus direcciones. Los pedidos que hiciste se
        conservan.
      </p>
      <DialogoConfirmacion
        abrir="Eliminar mi cuenta"
        titulo="¿Eliminar tu cuenta?"
        detalle="Se borran tu cuenta, tus datos y tus direcciones. Los pedidos se conservan. No se puede deshacer."
        confirmar="Sí, eliminar cuenta"
        enviando="Eliminando…"
        accion={eliminarCuenta}
      />
    </section>
  );
}
