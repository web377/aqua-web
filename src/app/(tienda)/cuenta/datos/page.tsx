import { EliminarCuenta } from "@/components/cuenta/EliminarCuenta";
import { FormularioDatos } from "@/components/cuenta/FormularioDatos";
import { esAdmin } from "@/lib/admin/acceso";
import { requerirCliente } from "@/lib/cuenta/acceso";
import { leerDatosCliente } from "@/lib/cuenta/datos";

export const instant = false;

export default async function PaginaMisDatos() {
  const usuario = await requerirCliente();
  const datos = await leerDatosCliente(usuario.id);

  return (
    <>
      <h1 className="mb-4 text-3xl font-bold text-primary">Mis datos</h1>
      <FormularioDatos inicial={datos} />
      {!esAdmin(usuario) && <EliminarCuenta />}
    </>
  );
}
