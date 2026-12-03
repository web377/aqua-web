import { Direcciones } from "@/components/cuenta/Direcciones";
import { requerirCliente } from "@/lib/cuenta/acceso";
import { leerDirecciones } from "@/lib/cuenta/datos";

export const instant = false;

export default async function PaginaDirecciones() {
  const usuario = await requerirCliente();
  const direcciones = await leerDirecciones(usuario.id);

  return (
    <>
      <h1 className="acento mb-6 text-3xl font-bold text-primary">Direcciones</h1>
      <Direcciones direcciones={direcciones} />
    </>
  );
}
