"use client";

// Edición de un producto: foto a la izquierda; datos y presentaciones a la
// derecha; una sola barra de guardar para todo.
import { useRouter, unstable_rethrow } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { CircleCheck } from "lucide-react";
import { guardarProducto, subirFoto } from "@/app/admin/(panel)/productos/acciones";
import { DialogoPanel } from "@/components/admin/DialogoPanel";
import { FotoProducto, type FotoPendiente } from "@/components/admin/FotoProducto";
import { Interruptor } from "@/components/admin/Interruptor";
import { useAvisoAlSalir } from "@/components/admin/useAvisoAlSalir";
import { MAXIMO_DESCRIPCION } from "@/lib/admin/validar";

type Variante = {
  id: string;
  codigo: string;
  etiqueta: string;
  /** Precio ya formateado. */
  precio: string;
  disponible: boolean;
  inactivaEnRibi: boolean;
};

const tarjeta = "rounded-2xl border border-gray-line bg-white p-5 shadow-suave";
const tituloTarjeta = "acento mb-4 text-lg font-bold text-primary";
const boton =
  "inline-flex min-h-11 items-center justify-center rounded-md px-5 font-semibold disabled:opacity-70";

export function EditorProducto({
  id,
  nombre,
  foto,
  descripcion,
  publicado,
  variantes,
}: {
  id: string;
  nombre: string;
  foto: string | null;
  descripcion: string;
  publicado: boolean;
  variantes: Variante[];
}) {
  const router = useRouter();
  const [texto, setTexto] = useState(descripcion);
  const [visible, setVisible] = useState(publicado);
  const [disponibles, setDisponibles] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(variantes.map((v) => [v.id, v.disponible])),
  );
  const [pendiente, setPendiente] = useState<FotoPendiente | null>(null);
  const [resultado, setResultado] = useState<{ texto: string; error: boolean } | null>(null);
  const [guardando, iniciar] = useTransition();
  const formulario = useRef<HTMLFormElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const idDetalle = useId();
  // Next conserva ocultas las páginas visitadas: con ids fijos, "Guardar" podría
  // enviar el formulario de otro producto.
  const idFormulario = useId();
  const idDescripcion = useId();

  // Y al volver a una de ellas, los datos del servidor pueden haber cambiado
  // (por ejemplo desde la lista): se parte otra vez de ellos.
  const firma = JSON.stringify([
    descripcion,
    publicado,
    variantes.map((v) => [v.id, v.disponible]),
  ]);
  const [firmaVista, setFirmaVista] = useState(firma);
  if (firma !== firmaVista) {
    setFirmaVista(firma);
    restablecer();
  }

  function restablecer() {
    setTexto(descripcion);
    setVisible(publicado);
    setDisponibles(Object.fromEntries(variantes.map((v) => [v.id, v.disponible])));
  }

  function salir() {
    if (!destino) return;
    const ruta = destino;
    // El diálogo se cierra antes: oculto seguiría bloqueando la página. Y al
    // volver no deben aparecer los cambios descartados.
    dialogo.current?.close();
    restablecer();
    setPendiente(null);
    setResultado(null);
    router.push(ruta);
  }

  // Se compara como lo guarda el servidor: sin espacios sobrantes.
  const normalizado = texto.replace(/\r\n/g, "\n").trim();
  const sinGuardar =
    normalizado !== descripcion.trim() ||
    visible !== publicado ||
    variantes.some((v) => disponibles[v.id] !== v.disponible) ||
    pendiente !== null;
  const { destino, olvidar } = useAvisoAlSalir(sinGuardar);

  useEffect(() => {
    if (destino) dialogo.current?.showModal();
  }, [destino]);

  // Libera la vista previa al reemplazarla o al salir.
  useEffect(() => {
    if (!pendiente) return;
    return () => URL.revokeObjectURL(pendiente.vista);
  }, [pendiente]);

  function cambiar<T>(aplicar: (valor: T) => void) {
    return (valor: T) => {
      setResultado(null);
      aplicar(valor);
    };
  }

  function guardar() {
    const datos = new FormData();
    datos.set("id", id);
    datos.set("descripcion", texto);
    if (visible) datos.set("publicado", "on");
    for (const v of variantes) {
      datos.set(`variante:${v.id}`, disponibles[v.id] ? "disponible" : "agotado");
    }

    setResultado(null);
    iniciar(async () => {
      try {
        const guardado = await guardarProducto({}, datos);
        if (guardado.error) {
          setResultado({ texto: guardado.error, error: true });
          return;
        }
        setTexto(normalizado);
        if (pendiente) {
          const envio = new FormData();
          envio.set("id", id);
          // El nombre no importa: el servidor lo ignora.
          envio.set("foto", pendiente.blob, "foto");
          const subida = await subirFoto({}, envio);
          if (subida.error) {
            setResultado({ texto: `Guardamos los datos, pero no la foto. ${subida.error}`, error: true });
            return;
          }
          setPendiente(null);
        }
        setResultado({ texto: "Cambios guardados.", error: false });
      } catch (error) {
        unstable_rethrow(error);
        setResultado({ texto: "No pudimos guardar el cambio. Intenta de nuevo.", error: true });
      }
    });
  }

  return (
    <>
      {/* Espacio al final para que la barra fija no tape el contenido. */}
      <div className="grid items-start gap-6 pb-28 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section aria-labelledby="titulo-foto" className={`aparecer ${tarjeta}`}>
          <h2 id="titulo-foto" className={tituloTarjeta}>
            Foto
          </h2>
          <FotoProducto
            id={id}
            nombre={nombre}
            url={foto}
            pendiente={pendiente}
            ocupado={guardando}
            onElegir={cambiar(setPendiente)}
          />
        </section>

        <form
          ref={formulario}
          id={idFormulario}
          // Con onSubmit (y no action) React no restablece los campos.
          onSubmit={(evento) => {
            evento.preventDefault();
            guardar();
          }}
          className="min-w-0 space-y-6"
        >
          <section aria-labelledby="titulo-datos" data-revelar className={tarjeta}>
            <h2 id="titulo-datos" className={tituloTarjeta}>
              Datos en la tienda
            </h2>
            <label htmlFor={idDescripcion} className="mb-1 block font-semibold">
              Descripción (texto plano)
            </label>
            <textarea
              id={idDescripcion}
              rows={6}
              maxLength={MAXIMO_DESCRIPCION}
              value={texto}
              onChange={(e) => cambiar(setTexto)(e.target.value)}
              className="w-full rounded-md border border-gray-muted bg-white px-3 py-2 text-base text-ink"
            />
            <p className="mb-3 text-right text-sm tabular-nums text-gray-text">
              {texto.length}/{MAXIMO_DESCRIPCION}
            </p>
            <Interruptor
              activo={visible}
              nombre="Publicado en la tienda"
              textoActivo="Publicado en la tienda"
              textoInactivo="Oculto en la tienda"
              onCambiar={cambiar(setVisible)}
            />
          </section>

          <section aria-labelledby="titulo-presentaciones" data-revelar className={tarjeta}>
            <h2 id="titulo-presentaciones" className="acento mb-1 text-lg font-bold text-primary">
              Presentaciones
            </h2>
            <p className="mb-3 text-sm text-gray-text">
              Nombre, códigos y precios son de solo lectura: vienen del catálogo
              y de Ribisoft.
            </p>
            <ul className="divide-y divide-gray-line border-y border-gray-line">
              {variantes.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-x-4 py-2">
                  <span className="min-w-0">
                    <span className="block font-semibold">{v.etiqueta}</span>
                    {v.inactivaEnRibi && (
                      <span className="inline-block rounded-full bg-amber-100 px-2 text-sm font-semibold text-amber-900">
                        Inactiva en Ribi
                      </span>
                    )}
                    <span className="block text-sm tabular-nums text-gray-text">
                      Código {v.codigo} · {v.precio}
                    </span>
                  </span>
                  <Interruptor
                    activo={disponibles[v.id]}
                    nombre={`Disponible: ${v.etiqueta}, código ${v.codigo}`}
                    textoActivo="Disponible"
                    textoInactivo="Agotado"
                    onCambiar={cambiar((valor: boolean) =>
                      setDisponibles((d) => ({ ...d, [v.id]: valor })),
                    )}
                  />
                </li>
              ))}
            </ul>
          </section>
        </form>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-line bg-white px-4 py-3 shadow-suave md:px-8 lg:left-64">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p aria-live="polite" className="mr-auto font-semibold">
            {resultado ? (
              resultado.error ? (
                <span className="text-brand-red">{resultado.texto}</span>
              ) : (
                <span className="aparecer inline-flex items-center gap-2 rounded-full bg-green-100 px-3 py-1 text-green-800">
                  <CircleCheck aria-hidden="true" className="size-5" />
                  {resultado.texto}
                </span>
              )
            ) : sinGuardar ? (
              <span className="text-ink">Tienes cambios sin guardar.</span>
            ) : (
              <span className="text-gray-text">Sin cambios pendientes.</span>
            )}
          </p>
          <button
            type="submit"
            form={idFormulario}
            disabled={guardando}
            className={`${boton} bg-primary text-white focus-visible:outline-primary`}
          >
            {guardando ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </div>

      <DialogoPanel
        ref={dialogo}
        idTitulo={idTitulo}
        idDetalle={idDetalle}
        bloqueado={false}
        alCerrar={olvidar}
      >
        <h2 id={idTitulo} className="text-xl font-bold text-primary">
          ¿Salir sin guardar?
        </h2>
        <p id={idDetalle} className="mt-2">
          Los cambios de {nombre} que no has guardado se perderán.
        </p>
        <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => dialogo.current?.close()}
            className={`${boton} border border-primary bg-white text-primary`}
          >
            Seguir editando
          </button>
          <button
            type="button"
            onClick={salir}
            className={`${boton} bg-brand-red text-white focus-visible:outline-brand-red`}
          >
            Salir sin guardar
          </button>
        </div>
      </DialogoPanel>
    </>
  );
}
