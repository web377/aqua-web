import { LogOut } from "lucide-react";
import { cerrarSesionCliente } from "../acciones";
import { botonSecundario } from "@/components/cuenta/campos";
import { EliminarCuenta } from "@/components/cuenta/EliminarCuenta";
import { esAdmin } from "@/lib/admin/acceso";
import { requerirCliente } from "@/lib/cuenta/acceso";

export const instant = false;

export default async function PaginaSeguridad() {
  const usuario = await requerirCliente();

  return (
    <>
      <h1 className="acento mb-6 text-3xl font-bold text-primary">Seguridad</h1>
      <section aria-labelledby="titulo-sesion">
        <h2 id="titulo-sesion" className="mb-2 text-xl font-bold text-primary">
          Cerrar sesión
        </h2>
        <p className="mb-3">Para volver a entrar te enviamos un código a tu correo.</p>
        <form action={cerrarSesionCliente}>
          <button type="submit" className={`${botonSecundario} gap-2`}>
            <LogOut aria-hidden="true" className="size-5" />
            Cerrar sesión
          </button>
        </form>
      </section>
      {!esAdmin(usuario) && <EliminarCuenta />}
    </>
  );
}
