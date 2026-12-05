// Mi cuenta con una sesión de administrador: en la tienda no es un cliente.
import Link from "next/link";
import { cerrarSesionCliente } from "@/app/(tienda)/cuenta/acciones";
import { botonPrimario, botonSecundario, claseTarjeta } from "./campos";

export function AvisoAdmin() {
  return (
    <section aria-labelledby="titulo-aviso-admin" className={`${claseTarjeta} mx-auto max-w-xl`}>
      <h1 id="titulo-aviso-admin" className="text-2xl font-bold text-primary">
        Iniciaste sesión como administrador
      </h1>
      <div className="flex flex-wrap gap-3">
        <Link href="/admin" prefetch={false} className={botonPrimario}>
          Ir al panel
        </Link>
        <form action={cerrarSesionCliente}>
          <button type="submit" className={botonSecundario}>
            Cerrar sesión
          </button>
        </form>
      </div>
    </section>
  );
}
