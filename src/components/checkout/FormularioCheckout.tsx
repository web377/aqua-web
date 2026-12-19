"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { business, whatsappUrl } from "@content/business";
import ciudades from "../../../data/ciudades-ribi.json";
import {
  AVISO_FUERA_DE_ZONAS,
  EntregaDomicilio,
  useCotizacion,
  type Cotizacion,
} from "@/components/checkout/EntregaDomicilio";
import { RegistrarAlMostrar } from "@/components/analitica/RegistrarAlMostrar";
import { registrarEvento, type ProductoDeEvento } from "@/lib/analitica/eventos";
import { useTurnstile } from "@/components/turnstile/useTurnstile";
import { Hueso } from "@/components/ui/Esqueleto";
import type { LineaCarrito } from "@/lib/carrito/carrito";
import { useCarrito } from "@/lib/carrito/useCarrito";
import type { DireccionGuardada } from "@/lib/cuenta/datos";
import { precargar } from "@/lib/cuenta/precarga";
import type { DatosCliente } from "@/lib/cuenta/validar";
import type { Punto } from "@/lib/domicilio/google-maps";
import type { EstadoLinea, RespuestaValidacion } from "@/lib/carrito/validar";
import { formatCOP } from "@/lib/format";
import { urlDePagoValida } from "@/lib/pagos/checkout-url";
import { mensajeWhatsappPedido } from "@/lib/pedidos/mensaje-whatsapp";
import {
  ciudadesDeEnvio,
  esVillavicencio,
  REGIMENES,
  validarCamposPedido,
  type DatosPedido,
} from "@/lib/pedidos/validar-entrada";

type Metodo = "recoger_en_tienda" | "domicilio" | "envio_otra_ciudad";

type Valores = {
  tipoDocumento: string;
  numeroDocumento: string;
  /** Solo se pide con NIT. */
  regimen: string;
  nombre: string;
  email: string;
  telefono: string;
  metodoEntrega: Metodo;
  departamentoId: string;
  ciudadId: string;
  direccion: string;
  indicaciones: string;
  /** Punto del domicilio; null hasta ubicarlo en el mapa. */
  punto: Punto | null;
  /** El pin se puso a mano: sobrevive a los cambios del texto de la dirección. */
  puntoManual: boolean;
  autorizaDatos: boolean;
};

type Confirmacion = {
  numero: string;
  totalCop: number;
  metodo: Metodo;
  ciudad?: string;
  departamento?: string;
};

type Errores = Partial<Record<string, string>>;

const VALORES_INICIALES: Valores = {
  tipoDocumento: "CC",
  numeroDocumento: "",
  regimen: "",
  nombre: "",
  email: "",
  telefono: "",
  metodoEntrega: "recoger_en_tienda",
  departamentoId: "",
  ciudadId: "",
  direccion: "",
  indicaciones: "",
  punto: null,
  puntoManual: false,
  autorizaDatos: false,
};

// Orden en que aparecen los campos: el foco va al primero con error.
const CAMPOS_EN_ORDEN = [
  "tipoDocumento",
  "numeroDocumento",
  "regimen",
  "nombre",
  "email",
  "telefono",
  "departamentoId",
  "ciudadId",
  "direccion",
  "ubicacion",
  "indicaciones",
  "autorizaDatos",
  "turnstileToken",
] as const;

function mensajeDeError(campo: string, tipoDocumento: string): string {
  switch (campo) {
    case "tipoDocumento":
      return "Selecciona el tipo de documento.";
    case "numeroDocumento":
      return tipoDocumento === "NIT"
        ? "Escribe el NIT solo con números, sin guion ni dígito de verificación."
        : "Escribe solo números, entre 5 y 15 dígitos.";
    case "regimen":
      return "Selecciona el régimen tributario.";
    case "nombre":
      return "Escribe tu nombre completo, entre 3 y 120 caracteres.";
    case "email":
      return "Escribe un correo válido, por ejemplo nombre@correo.com.";
    case "telefono":
      return "Escribe tu celular de 10 dígitos.";
    case "departamentoId":
      return "Selecciona el departamento.";
    case "ciudadId":
      return "Selecciona la ciudad.";
    case "direccion":
      return "Escribe la dirección completa, entre 5 y 200 caracteres.";
    case "ubicacion":
      return "Marca tu ubicación en el mapa.";
    case "indicaciones":
      return "Las indicaciones pueden tener hasta 300 caracteres.";
    case "autorizaDatos":
      return "Debes autorizar el tratamiento de tus datos para continuar.";
    case "turnstileToken":
      return "Completa la verificación para continuar.";
    default:
      return "Revisa los datos e intenta de nuevo.";
  }
}

function armarCuerpo(
  v: Valores,
  lineas: LineaCarrito[],
  turnstileToken: string,
  claveIdempotencia: string,
) {
  return {
    tipoDocumento: v.tipoDocumento,
    numeroDocumento: v.numeroDocumento,
    ...(v.tipoDocumento === "NIT" ? { regimen: v.regimen } : {}),
    nombre: v.nombre,
    email: v.email,
    telefono: v.telefono,
    metodoEntrega: v.metodoEntrega,
    // En recoger en tienda no se envía dirección.
    ...(v.metodoEntrega === "envio_otra_ciudad"
      ? {
          departamentoId: v.departamentoId,
          ciudadId: v.ciudadId,
          direccion: v.direccion,
          indicaciones: v.indicaciones,
        }
      : {}),
    // En domicilio solo van la dirección y el punto: la zona y la tarifa las
    // calcula el servidor.
    ...(v.metodoEntrega === "domicilio"
      ? {
          direccion: v.direccion,
          indicaciones: v.indicaciones,
          lat: v.punto?.lat,
          lng: v.punto?.lng,
        }
      : {}),
    lineas,
    autorizaDatos: v.autorizaDatos,
    turnstileToken,
    claveIdempotencia,
  };
}

// Revisa todos los campos a la vez con el mismo validador que usa el servidor y
// devuelve un mensaje por cada campo con error. Si solo falla algo que no tiene
// campo en pantalla (carrito, clave), no hay mensajes y tampoco datos.
function erroresDe(
  v: Valores,
  lineas: LineaCarrito[],
  turnstileToken: string,
  clave: string,
): { errores: Errores; datos?: DatosPedido } {
  const r = validarCamposPedido(armarCuerpo(v, lineas, turnstileToken, clave));
  if ("datos" in r) return { errores: {}, datos: r.datos };
  const errores: Errores = {};
  for (const campo of CAMPOS_EN_ORDEN) {
    if (r.errores[campo]) errores[campo] = mensajeDeError(campo, v.tipoDocumento);
  }
  return { errores };
}

// ---------------------------------------------------------------------------
// Estilos
// ---------------------------------------------------------------------------

const AVISOS_LINEA: Record<Exclude<EstadoLinea, "ok">, string> = {
  agotado: "Agotado",
  sin_precio: "Ya no tiene precio",
  no_existe: "Ya no está disponible",
};

const tarjeta = "rounded-lg border border-gray-line bg-white p-4 sm:p-6";
const enlace =
  "inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline";
const botonPrincipal =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-80";
// Mínimo 16 px (text-base) para que el celular no haga zoom al enfocar.
const control =
  "min-h-11 w-full rounded-md border bg-white px-3 text-base text-ink disabled:cursor-not-allowed disabled:bg-neutral disabled:text-gray-muted";

function claseControl(error: string | undefined) {
  return `${control} ${error ? "border-brand-red" : "border-gray-muted"}`;
}

const sinMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Cambio del panel de entrega: el que sale se desvanece, el que entra aparece y lo
 * que está debajo se desliza a su nuevo sitio, sin saltos. Solo anima opacity y
 * transform.
 */
function useTransicionDeEntrega(metodo: Metodo) {
  // visible: el panel que está en pantalla; va detrás de metodo mientras sale.
  const [visible, setVisible] = useState(metodo);
  const panel = useRef<HTMLDivElement>(null);
  const debajo = useRef<HTMLElement>(null);
  const posicionPrevia = useRef<number | null>(null);

  useEffect(() => {
    if (metodo === visible) return;
    let vigente = true;
    // Recoger en tienda no tiene panel: no hay nada que desvanecer.
    const salida =
      visible === "recoger_en_tienda" || sinMovimiento()
        ? undefined
        : panel.current?.animate(
            [
              { opacity: 1, transform: "none" },
              { opacity: 0, transform: "translateY(-8px)" },
            ],
            { duration: 150, easing: "ease-out", fill: "forwards" },
          );
    Promise.resolve(salida?.finished).then(
      () => {
        if (!vigente) return;
        posicionPrevia.current = debajo.current?.getBoundingClientRect().top ?? null;
        setVisible(metodo);
      },
      // La animación se canceló porque se volvió a cambiar de método.
      () => {},
    );
    return () => {
      vigente = false;
      salida?.cancel();
    };
  }, [metodo, visible]);

  useLayoutEffect(() => {
    const antes = posicionPrevia.current;
    posicionPrevia.current = null;
    if (antes === null || sinMovimiento()) return;
    const opciones = { duration: 200, easing: "ease-out" };
    panel.current?.animate(
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "none" },
      ],
      opciones,
    );
    const despues = debajo.current?.getBoundingClientRect().top;
    if (despues !== undefined && despues !== antes) {
      debajo.current?.animate(
        [{ transform: `translateY(${antes - despues}px)` }, { transform: "none" }],
        opciones,
      );
    }
  }, [visible]);

  return { visible, panel, debajo };
}

type PropsControl = {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

function Campo({
  campo,
  etiqueta,
  ayuda,
  error,
  children,
}: {
  campo: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: (props: PropsControl) => ReactNode;
}) {
  const id = `campo-${campo}`;
  const describedby =
    [ayuda ? `${id}-ayuda` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") ||
    undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold text-ink">
        {etiqueta}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedby })}
      {ayuda && (
        <p id={`${id}-ayuda`} className="mt-1 text-sm text-gray-text">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-brand-red">
          {error}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componente principal: valida el carrito y decide qué mostrar
// ---------------------------------------------------------------------------

type Resultado = { clave: string; datos?: RespuestaValidacion; error?: true };

export function FormularioCheckout({ pagoEnLinea = false }: { pagoEnLinea?: boolean }) {
  const { lineas, vaciar } = useCarrito();
  // false en el servidor y en la hidratación, para no parpadear "carrito vacío".
  const hidratado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [resultado, setResultado] = useState<Resultado | null>(null);
  // Sube para volver a validar (reintentar o tras un 409) aunque las líneas sean las mismas.
  const [intento, setIntento] = useState(0);
  // Guarda con la confirmación las líneas que tenía el carrito al crear el pedido:
  // sirve para saber cuándo el cliente ya empezó otra compra.
  const [confirmacion, setConfirmacion] = useState<{
    datos: Confirmacion;
    lineas: LineaCarrito[];
  } | null>(null);
  // Tras un 409 el formulario se conserva (con lo escrito) aunque haya líneas
  // que ya no están disponibles; solo se bloquea el envío.
  const [conservarFormulario, setConservarFormulario] = useState(false);

  const clave = JSON.stringify(lineas);

  // Esta página no se vuelve a montar al salir y volver (Cache Components la
  // conserva) ni al pulsar "Ir a pagar" estando en ella: el estado sobrevive.
  // Al salir se olvida la confirmación, para no mostrarla de nuevo con el
  // carrito vacío.
  useEffect(() => () => setConfirmacion(null), []);

  useEffect(() => {
    if (!hidratado || lineas.length === 0) return;
    const controlador = new AbortController();
    fetch("/api/carrito/validar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lineas }),
      cache: "no-store",
      signal: controlador.signal,
    })
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error("validacion_fallida");
        return respuesta.json() as Promise<RespuestaValidacion>;
      })
      .then((datos) => setResultado({ clave: JSON.stringify(lineas), datos }))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setResultado({ clave: JSON.stringify(lineas), error: true });
      });
    return () => controlador.abort();
  }, [hidratado, lineas, intento]);

  // La confirmación va primero: al crear el pedido el carrito se vacía y, sin
  // esto, se vería "Tu carrito está vacío". Se mantiene mientras el carrito siga
  // vacío (o sea el mismo de antes de vaciarse); si el cliente agrega productos
  // empieza otra compra y se descarta, con lo que el formulario se monta de
  // nuevo y con él una clave de idempotencia nueva.
  const confirmacionVigente =
    confirmacion !== null && (lineas.length === 0 || lineas === confirmacion.lineas);
  if (confirmacion && !confirmacionVigente) setConfirmacion(null);
  if (confirmacion && confirmacionVigente) {
    return <ConfirmacionPedido confirmacion={confirmacion.datos} />;
  }

  if (!hidratado) return <Esqueleto />;

  if (lineas.length === 0) {
    return (
      <div className="py-8">
        <p className="mb-4 text-lg">Tu carrito está vacío.</p>
        <Link href="/catalogo" className={enlace}>
          Ver productos
        </Link>
      </div>
    );
  }

  const vigente = resultado?.clave === clave;
  if (resultado?.error && vigente) {
    return (
      <div className="py-8">
        <p role="alert" className="mb-4 text-lg">
          No pudimos revisar tu carrito. Intenta de nuevo.
        </p>
        <button
          type="button"
          onClick={() => {
            setResultado(null);
            setIntento((n) => n + 1);
          }}
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-white focus-visible:outline-primary"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const datos = resultado?.datos;
  if (!datos || !vigente) return <Esqueleto />;

  const cantidadLocal = new Set(lineas.map((l) => l.codigo));
  const filas = datos.lineas.filter((l) => cantidadLocal.has(l.codigo));
  const hayProblemas = filas.some((l) => l.estado !== "ok");
  if (hayProblemas && !conservarFormulario) {
    return (
      <div className="py-8">
        <p role="alert" className="mb-4 text-lg">
          Algunos productos de tu carrito cambiaron de disponibilidad. Revisa el
          carrito antes de continuar.
        </p>
        <Link href="/carrito" className={enlace}>
          Volver al carrito
        </Link>
      </div>
    );
  }

  return (
    <Formulario
      pagoEnLinea={pagoEnLinea}
      lineas={lineas}
      filas={filas}
      subtotalCop={datos.subtotalCop}
      hayProblemas={hayProblemas}
      onRevalidar={() => {
        setConservarFormulario(true);
        setIntento((n) => n + 1);
      }}
      onCreado={(c) => {
        setConfirmacion({ datos: c, lineas });
        vaciar();
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Formulario
// ---------------------------------------------------------------------------

/** Lo que la analítica puede saber de las líneas: nada del comprador. */
function productosDeEvento(filas: RespuestaValidacion["lineas"]): ProductoDeEvento[] {
  return filas.flatMap((l) =>
    l.estado === "ok" && l.producto && l.precioCop !== null
      ? [{ codigo: l.codigo, nombre: l.producto.nombre, cantidad: l.cantidad, precioCop: l.precioCop }]
      : [],
  );
}

function Formulario({
  pagoEnLinea,
  lineas,
  filas,
  subtotalCop,
  hayProblemas,
  onRevalidar,
  onCreado,
}: {
  /** El pedido se paga en Mercado Pago (salvo el envío a otra ciudad). */
  pagoEnLinea: boolean;
  lineas: LineaCarrito[];
  filas: RespuestaValidacion["lineas"];
  subtotalCop: number;
  hayProblemas: boolean;
  onRevalidar: () => void;
  onCreado: (c: Confirmacion) => void;
}) {
  const [valores, setValores] = useState<Valores>(VALORES_INICIALES);
  const [errores, setErrores] = useState<Errores>({});
  const [aviso, setAviso] = useState<{ texto: string; carrito?: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const router = useRouter();
  // Ya se mandó al comprador a Mercado Pago: el botón queda deshabilitado.
  const [redirigiendo, setRedirigiendo] = useState(false);
  const { contenedor: contenedorTurnstile, token: tokenTurnstile, fallo: falloTurnstile, reiniciar: reiniciarTurnstile } = useTurnstile();
  // Una clave por intento de compra: se reutiliza en los reintentos y solo se
  // cambia si cambia el carrito. Al crear el pedido se descarta: aunque el
  // cliente vuelva a comprar lo mismo, el servidor devolvería el pedido viejo.
  const claveRef = useRef<{ carrito: string; id: string } | null>(null);
  const [direcciones, setDirecciones] = useState<DireccionGuardada[]>([]);
  const [direccionElegida, setDireccionElegida] = useState("");

  // Con sesión se precargan los datos de la cuenta. Sin sesión, o si falla, el
  // formulario queda como siempre.
  useEffect(() => {
    const controlador = new AbortController();
    fetch("/api/cuenta/checkout", { cache: "no-store", signal: controlador.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          json: {
            cuenta: {
              email: string;
              cliente: DatosCliente | null;
              direcciones: DireccionGuardada[];
            } | null;
          } | null,
        ) => {
          const cuenta = json?.cuenta;
          if (!cuenta) return;
          setValores((v) => precargar(v, cuenta.email, cuenta.cliente));
          setDirecciones(cuenta.direcciones);
        },
      )
      .catch(() => {});
    return () => controlador.abort();
  }, []);

  function elegirDireccion(id: string) {
    setDireccionElegida(id);
    const d = direcciones.find((x) => x.id === id);
    // Villavicencio va por Domicilio, que no usa departamento ni ciudad. Trae el
    // pin guardado; si no tiene, hay que marcarlo.
    const local = d !== undefined && esVillavicencio(d.departamentoId, d.ciudadId);
    setValores((v) => ({
      ...v,
      ...(d ? { metodoEntrega: local ? "domicilio" : "envio_otra_ciudad" } : {}),
      punto: local ? d.punto : null,
      puntoManual: false,
      departamentoId: local ? "" : (d?.departamentoId ?? ""),
      ciudadId: local ? "" : (d?.ciudadId ?? ""),
      direccion: d?.direccion ?? "",
      indicaciones: d?.indicaciones ?? "",
    }));
    setErrores((e) => ({
      ...e,
      departamentoId: undefined,
      ciudadId: undefined,
      direccion: undefined,
      ubicacion: undefined,
      indicaciones: undefined,
    }));
  }

  const envio = valores.metodoEntrega === "envio_otra_ciudad";
  const domicilio = valores.metodoEntrega === "domicilio";
  const pagaEnLinea = pagoEnLinea && !envio;
  // Mínimo para pagar en línea (el servidor lo vuelve a revisar con sus precios).
  const faltaParaMinimo = pagaEnLinea ? business.pagoEnLineaMinimo - subtotalCop : 0;
  const { cotizacion, reintentar } = useCotizacion(domicilio ? valores.punto : null);
  const { visible, panel, debajo } = useTransicionDeEntrega(valores.metodoEntrega);
  // Mientras se recalcula el domicilio se deja el valor anterior: el total no
  // baja y vuelve a subir.
  const [ultimoResumen, setUltimoResumen] = useState<{ texto: string; valor: number } | null>(null);
  const departamento = ciudades.departamentos.find((d) => d.id === valores.departamentoId);
  const opcionesCiudad = ciudadesDeEnvio(valores.departamentoId);

  // La elegida solo se muestra en el método que le corresponde: si la persona
  // cambia de método a mano, el selector vuelve a "Escribir otra dirección".
  const elegida = direcciones.find((x) => x.id === direccionElegida);
  const valorSelector =
    elegida && esVillavicencio(elegida.departamentoId, elegida.ciudadId) === domicilio
      ? elegida.id
      : "";
  const selectorDirecciones = direcciones.length > 0 && (
    <Campo campo="direccionGuardada" etiqueta="Dirección guardada">
      {(p) => (
        <select
          {...p}
          value={valorSelector}
          onChange={(e) => elegirDireccion(e.target.value)}
          className={claseControl(undefined)}
        >
          <option value="">Escribir otra dirección</option>
          {direcciones.map((d) => (
            <option key={d.id} value={d.id}>
              {d.direccion}, {d.ciudad}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );

  function cambiar<K extends keyof Valores>(campo: K, valor: Valores[K]) {
    // Con otra dirección, el punto que salió de la anterior deja de valer; el que
    // el comprador marcó en el mapa se conserva.
    setValores((v) => ({
      ...v,
      [campo]: valor,
      ...(campo === "direccion" && !v.puntoManual ? { punto: null } : {}),
    }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  }

  function ubicarEn(punto: Punto, origen: { manual: boolean; direccion?: string }) {
    const { manual, direccion } = origen;
    setValores((v) => ({
      ...v,
      punto,
      puntoManual: manual,
      ...(direccion === undefined ? {} : { direccion }),
    }));
    setErrores((e) => ({
      ...e,
      ubicacion: undefined,
      // Marcar el mapa no corrige un error del texto.
      ...(direccion === undefined ? {} : { direccion: undefined }),
    }));
  }

  // Desplazamiento suave hasta el campo, y el foco en él.
  function enfocar(campo: string) {
    const elemento = document.getElementById(`campo-${campo}`);
    elemento?.focus({ preventScroll: true });
    elemento?.scrollIntoView({ block: "center", behavior: sinMovimiento() ? "auto" : "smooth" });
  }

  // Cuando Turnstile entrega el token, su error deja de tener sentido.
  const errorTurnstile = tokenTurnstile ? undefined : errores.turnstileToken;

  // Si el comprador vuelve atrás desde Mercado Pago, el navegador restaura esta
  // página tal como estaba: se rehabilita el botón y se pide otro token de
  // verificación (el anterior ya se gastó). La clave se conserva: el servidor
  // devuelve el mismo pedido y la misma order.
  useEffect(() => {
    function alVolver(evento: PageTransitionEvent) {
      if (!evento.persisted) return;
      setRedirigiendo(false);
      reiniciarTurnstile();
    }
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, [reiniciarTurnstile]);

  // El token de verificación más reciente, para el reintento automático (que
  // corre con valores de un render anterior).
  const tokenRef = useRef(tokenTurnstile);
  useEffect(() => {
    tokenRef.current = tokenTurnstile;
  }, [tokenTurnstile]);

  async function esperarTokenNuevo(): Promise<boolean> {
    const limite = Date.now() + 20_000;
    while (Date.now() < limite) {
      if (tokenRef.current) return true;
      await new Promise((resolver) => setTimeout(resolver, 200));
    }
    return false;
  }

  async function enviar(evento?: React.FormEvent<HTMLFormElement>, esReintento = false) {
    evento?.preventDefault();
    if (!esReintento && (enviando || redirigiendo)) return;
    const token = tokenRef.current;

    const carritoClave = JSON.stringify(lineas);
    if (claveRef.current?.carrito !== carritoClave) {
      claveRef.current = { carrito: carritoClave, id: crypto.randomUUID() };
    }
    const claveIdempotencia = claveRef.current.id;

    const { errores: nuevos, datos } = erroresDe(valores, lineas, token, claveIdempotencia);
    const primero = CAMPOS_EN_ORDEN.find((c) => nuevos[c]);
    if (primero || !datos) {
      setErrores(nuevos);
      setAviso(
        primero
          ? { texto: "Revisa los campos marcados." }
          : { texto: "Revisa los datos e intenta de nuevo." },
      );
      if (primero) enfocar(primero);
      return;
    }

    // Solo una zona con tarifa permite continuar con domicilio. El servidor lo
    // vuelve a comprobar.
    if (domicilio && cotizacion.estado !== "con_tarifa") {
      const texto =
        cotizacion.estado === "calculando"
          ? "Estamos calculando el domicilio. Espera un momento."
          : cotizacion.estado === "sin_cobertura"
            ? "En esta zona no tenemos domicilio. Puedes recoger tu pedido en la tienda."
            : cotizacion.estado === "fuera_de_zonas"
              ? AVISO_FUERA_DE_ZONAS
              : "Revisa el punto de entrega en el mapa.";
      setErrores({});
      setAviso({ texto });
      enfocar("ubicacion");
      return;
    }

    setErrores({});
    setAviso(null);
    setEnviando(true);
    const cuerpo = armarCuerpo(valores, lineas, token, claveIdempotencia);

    let respuesta: Response;
    try {
      respuesta = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
        cache: "no-store",
      });
    } catch {
      reiniciarTurnstile();
      setEnviando(false);
      setAviso({ texto: "No pudimos crear tu pedido. Intenta de nuevo." });
      return;
    }

    let json: unknown = null;
    try {
      json = await respuesta.json();
    } catch {
      // Sin cuerpo legible: se trata según el código HTTP.
    }

    if (respuesta.status === 201) {
      const r = json as { numero?: unknown; totalCop?: unknown; checkoutUrl?: unknown } | null;
      // Pago en línea: se manda al comprador a Mercado Pago. El carrito no se
      // vacía ni se muestra la confirmación: eso pasa cuando el pago se aprueba.
      if (r?.checkoutUrl !== undefined) {
        const destino = urlDePagoValida(r.checkoutUrl);
        if (destino && typeof r.totalCop === "number") {
          registrarEvento("pedido_creado", productosDeEvento(filas), r.totalCop);
          setEnviando(false);
          setRedirigiendo(true);
          window.location.assign(destino);
          return;
        }
        // Una dirección que no es de Mercado Pago nunca se abre.
        reiniciarTurnstile();
        setEnviando(false);
        setAviso({ texto: "No pudimos iniciar el pago. Intenta de nuevo en unos minutos." });
        claveRef.current = null;
        return;
      }
      if (typeof r?.numero === "string" && typeof r.totalCop === "number") {
        const entrega = datos.entrega;
        // El valor es el total que calculó el servidor; el número no se envía.
        registrarEvento("pedido_creado", productosDeEvento(filas), r.totalCop);
        claveRef.current = null;
        onCreado({
          numero: r.numero,
          totalCop: r.totalCop,
          metodo: entrega.metodo,
          ...(entrega.metodo === "envio_otra_ciudad"
            ? { ciudad: entrega.ciudad, departamento: entrega.departamento }
            : {}),
        });
        return;
      }
    }

    // Ya hay un pago en proceso para este pedido (efectivo, transferencia): no se
    // crea otro; se va a la pantalla de espera con la misma clave.
    if (
      respuesta.status === 409 &&
      (json as { error?: unknown } | null)?.error === "pago_en_verificacion"
    ) {
      const numeroEnProceso = (json as { numero?: unknown }).numero;
      if (typeof numeroEnProceso === "string" && /^AQ-\d{4}-\d{6}$/.test(numeroEnProceso)) {
        setRedirigiendo(true);
        router.push(
          `/pago/resultado?pedido=${encodeURIComponent(numeroEnProceso)}&c=${encodeURIComponent(claveIdempotencia)}`,
        );
        return;
      }
      setEnviando(false);
      setAviso({ texto: "No pudimos crear tu pedido. Intenta de nuevo." });
      return;
    }

    // El pedido de una clave repetida ya se cerró (pagó, venció o se canceló): se
    // empieza uno nuevo con otra clave y otro token, una sola vez. Si el
    // reintento también falla, sale el mensaje genérico.
    if (
      respuesta.status === 409 &&
      (json as { error?: unknown } | null)?.error === "pedido_cerrado"
    ) {
      claveRef.current = null;
      reiniciarTurnstile();
      tokenRef.current = "";
      if (!esReintento && (await esperarTokenNuevo())) {
        await enviar(undefined, true);
        return;
      }
      setEnviando(false);
      setAviso({ texto: "No pudimos crear tu pedido. Intenta de nuevo." });
      return;
    }

    // Cualquier otra respuesta: el token ya se gastó.
    reiniciarTurnstile();
    setEnviando(false);

    if (respuesta.status === 400) {
      const campo = (json as { campo?: unknown } | null)?.campo;
      if (typeof campo === "string" && CAMPOS_EN_ORDEN.some((c) => c === campo)) {
        setErrores({ [campo]: mensajeDeError(campo, valores.tipoDocumento) });
        setAviso({ texto: "Revisa los campos marcados." });
        enfocar(campo);
        return;
      }
      setAviso({ texto: "Revisa los datos e intenta de nuevo." });
    } else if (respuesta.status === 403) {
      setAviso({ texto: "No pudimos verificar el envío. Intenta de nuevo." });
    } else if (
      respuesta.status === 422 &&
      (json as { error?: unknown } | null)?.error === "monto_minimo"
    ) {
      setAviso({
        texto: `El pago en línea es para compras desde ${formatCOP(business.pagoEnLineaMinimo)} en productos.`,
      });
    } else if (respuesta.status === 422) {
      setAviso({
        texto: "En esta zona no tenemos domicilio. Puedes recoger tu pedido en la tienda.",
      });
    } else if (respuesta.status === 409) {
      setAviso({ texto: "Algunos productos cambiaron de disponibilidad.", carrito: true });
      onRevalidar();
    } else if (respuesta.status === 502 && (json as { error?: unknown } | null)?.error === "pago_no_disponible") {
      setAviso({ texto: "No pudimos iniciar el pago. Intenta de nuevo en unos minutos." });
      // El pedido quedó cancelado: el siguiente intento es un pedido nuevo.
      claveRef.current = null;
    } else if (respuesta.status === 429) {
      setAviso({
        texto: "Hiciste varios pedidos seguidos. Escríbenos por WhatsApp si necesitas otro.",
      });
    } else {
      setAviso({ texto: "No pudimos crear tu pedido. Intenta de nuevo." });
    }
  }

  const calculando = domicilio && cotizacion.estado === "calculando";
  const resumenActual = resumirDomicilio(cotizacion, subtotalCop);
  if (!calculando) {
    const nuevo = cotizacion.estado === "con_tarifa" ? resumenActual : null;
    if (nuevo?.texto !== ultimoResumen?.texto || nuevo?.valor !== ultimoResumen?.valor) {
      setUltimoResumen(nuevo);
    }
  }
  const resumenDomicilio = (calculando && ultimoResumen) || resumenActual;
  const claseCifra = `tabular-nums transition-opacity duration-200 ease-out ${calculando ? "opacity-60" : ""}`;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <RegistrarAlMostrar nombre="begin_checkout" productos={productosDeEvento(filas)} />
      {enviando && <CreandoPedido />}
      {/* method="post": si se envía antes de que cargue el JavaScript, el
          navegador no pone los datos en la URL. */}
      <form method="post" onSubmit={enviar} noValidate className="space-y-6">
        <section aria-labelledby="titulo-datos" className={tarjeta}>
          <h2 id="titulo-datos" className="mb-4 text-xl font-bold text-primary">
            Tus datos
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo campo="tipoDocumento" etiqueta="Tipo de documento" error={errores.tipoDocumento}>
              {(p) => (
                <select
                  {...p}
                  name="tipoDocumento"
                  value={valores.tipoDocumento}
                  onChange={(e) => cambiar("tipoDocumento", e.target.value)}
                  className={claseControl(errores.tipoDocumento)}
                >
                  <option value="CC">Cédula de ciudadanía</option>
                  <option value="CE">Cédula de extranjería</option>
                  <option value="NIT">NIT</option>
                </select>
              )}
            </Campo>
            <Campo
              campo="numeroDocumento"
              etiqueta="Número de documento"
              ayuda={valores.tipoDocumento === "NIT" ? "Sin dígito de verificación" : undefined}
              error={errores.numeroDocumento}
            >
              {(p) => (
                <input
                  {...p}
                  name="numeroDocumento"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={valores.numeroDocumento}
                  onChange={(e) => cambiar("numeroDocumento", e.target.value)}
                  className={claseControl(errores.numeroDocumento)}
                />
              )}
            </Campo>
            {valores.tipoDocumento === "NIT" && (
              <div className="sm:col-span-2">
                <Campo campo="regimen" etiqueta="Régimen tributario" error={errores.regimen}>
                  {(p) => (
                    <select
                      {...p}
                      name="regimen"
                      required
                      value={valores.regimen}
                      onChange={(e) => cambiar("regimen", e.target.value)}
                      className={claseControl(errores.regimen)}
                    >
                      <option value="">Selecciona el régimen</option>
                      {REGIMENES.map((r) => (
                        <option key={r.codigo} value={r.codigo}>
                          {r.nombre}
                        </option>
                      ))}
                    </select>
                  )}
                </Campo>
              </div>
            )}
            <div className="sm:col-span-2">
              <Campo campo="nombre" etiqueta="Nombre completo" error={errores.nombre}>
                {(p) => (
                  <input
                    {...p}
                    name="nombre"
                    type="text"
                    autoComplete="name"
                    value={valores.nombre}
                    onChange={(e) => cambiar("nombre", e.target.value)}
                    className={claseControl(errores.nombre)}
                  />
                )}
              </Campo>
            </div>
            <Campo campo="email" etiqueta="Correo electrónico" error={errores.email}>
              {(p) => (
                <input
                  {...p}
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={valores.email}
                  onChange={(e) => cambiar("email", e.target.value)}
                  className={claseControl(errores.email)}
                />
              )}
            </Campo>
            <Campo campo="telefono" etiqueta="Celular" ayuda="10 dígitos" error={errores.telefono}>
              {(p) => (
                <input
                  {...p}
                  name="telefono"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  value={valores.telefono}
                  onChange={(e) => cambiar("telefono", e.target.value)}
                  className={claseControl(errores.telefono)}
                />
              )}
            </Campo>
          </div>
        </section>

        <fieldset className={tarjeta}>
          <legend className="float-left mb-4 w-full text-xl font-bold text-primary">Entrega</legend>
          <div className="clear-both space-y-3">
            <OpcionEntrega
              valor="recoger_en_tienda"
              seleccionada={valores.metodoEntrega === "recoger_en_tienda"}
              onSeleccionar={() => cambiar("metodoEntrega", "recoger_en_tienda")}
              titulo="Recoger en tienda"
              detalle={`${business.address.street}, ${business.address.city}`}
            />
            <OpcionEntrega
              valor="domicilio"
              seleccionada={domicilio}
              onSeleccionar={() => cambiar("metodoEntrega", "domicilio")}
              titulo="Domicilio en Villavicencio"
              detalle="Te lo llevamos a tu dirección."
            />
            <OpcionEntrega
              valor="envio_otra_ciudad"
              seleccionada={envio}
              onSeleccionar={() => cambiar("metodoEntrega", "envio_otra_ciudad")}
              titulo="Envío a otra ciudad"
              detalle="Despachamos a otras ciudades del país."
            />
          </div>

          <div key={visible} ref={panel}>
            {visible === "domicilio" && (
              <div className="mt-4 space-y-4">
                {selectorDirecciones}
                <EntregaDomicilio
                  direccion={valores.direccion}
                  punto={valores.punto}
                  puntoManual={valores.puntoManual}
                  cotizacion={cotizacion}
                  subtotalCop={subtotalCop}
                  errorDireccion={errores.direccion}
                  errorUbicacion={errores.ubicacion}
                  claseCampo={claseControl(errores.direccion)}
                  onEscribir={(direccion) => cambiar("direccion", direccion)}
                  onPunto={ubicarEn}
                  onReintentar={reintentar}
                />
                <Campo
                  campo="indicaciones"
                  etiqueta="Indicaciones (opcional)"
                  error={errores.indicaciones}
                >
                  {(p) => (
                    <textarea
                      {...p}
                      name="indicaciones"
                      rows={3}
                      maxLength={300}
                      value={valores.indicaciones}
                      onChange={(e) => cambiar("indicaciones", e.target.value)}
                      className={`${claseControl(errores.indicaciones)} py-2`}
                    />
                  )}
                </Campo>
              </div>
            )}

            {visible === "envio_otra_ciudad" && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {selectorDirecciones && <div className="sm:col-span-2">{selectorDirecciones}</div>}
                <Campo campo="departamentoId" etiqueta="Departamento" error={errores.departamentoId}>
                  {(p) => (
                    <select
                      {...p}
                      name="departamentoId"
                      autoComplete="address-level1"
                      value={valores.departamentoId}
                      onChange={(e) => {
                        setValores((v) => ({ ...v, departamentoId: e.target.value, ciudadId: "" }));
                        setErrores((er) => ({ ...er, departamentoId: undefined, ciudadId: undefined }));
                      }}
                      className={claseControl(errores.departamentoId)}
                    >
                      <option value="">Selecciona…</option>
                      {ciudades.departamentos.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nombre}
                        </option>
                      ))}
                    </select>
                  )}
                </Campo>
                <Campo campo="ciudadId" etiqueta="Ciudad" error={errores.ciudadId}>
                  {(p) => (
                    <select
                      {...p}
                      name="ciudadId"
                      autoComplete="address-level2"
                      disabled={!departamento}
                      value={valores.ciudadId}
                      onChange={(e) => cambiar("ciudadId", e.target.value)}
                      className={claseControl(errores.ciudadId)}
                    >
                      <option value="">
                        {departamento ? "Selecciona…" : "Primero elige el departamento"}
                      </option>
                      {opcionesCiudad.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}
                        </option>
                      ))}
                    </select>
                  )}
                </Campo>
                <div className="sm:col-span-2">
                  <Campo campo="direccion" etiqueta="Dirección" error={errores.direccion}>
                    {(p) => (
                      <input
                        {...p}
                        name="direccion"
                        type="text"
                        autoComplete="street-address"
                        value={valores.direccion}
                        onChange={(e) => cambiar("direccion", e.target.value)}
                        className={claseControl(errores.direccion)}
                      />
                    )}
                  </Campo>
                </div>
                <div className="sm:col-span-2">
                  <Campo
                    campo="indicaciones"
                    etiqueta="Indicaciones (opcional)"
                    error={errores.indicaciones}
                  >
                    {(p) => (
                      <textarea
                        {...p}
                        name="indicaciones"
                        rows={3}
                        maxLength={300}
                        value={valores.indicaciones}
                        onChange={(e) => cambiar("indicaciones", e.target.value)}
                        className={`${claseControl(errores.indicaciones)} py-2`}
                      />
                    )}
                  </Campo>
                </div>
                <p className="rounded-md bg-neutral p-3 text-sm text-gray-text sm:col-span-2">
                  El flete lo pagas tú y lo coordinamos contigo por WhatsApp. Aqua no lo cobra en la
                  tienda en línea.
                </p>
              </div>
            )}
          </div>
        </fieldset>

        <section ref={debajo} className={tarjeta}>
          <div>
            <div className="flex items-start gap-3">
              <input
                id="campo-autorizaDatos"
                type="checkbox"
                name="autorizaDatos"
                checked={valores.autorizaDatos}
                onChange={(e) => cambiar("autorizaDatos", e.target.checked)}
                aria-invalid={Boolean(errores.autorizaDatos)}
                aria-describedby={errores.autorizaDatos ? "campo-autorizaDatos-error" : undefined}
                className="mt-1 size-5 shrink-0 accent-primary"
              />
              <label htmlFor="campo-autorizaDatos" className="py-1">
                Autorizo el tratamiento de mis datos personales según la{" "}
                <Link
                  href="/legal/datos"
                  target="_blank"
                  rel="noopener"
                  className="font-semibold text-primary underline underline-offset-2 hover:no-underline"
                >
                  Política de tratamiento de datos
                </Link>
                .
              </label>
            </div>
            {errores.autorizaDatos && (
              <p
                id="campo-autorizaDatos-error"
                className="mt-1 text-sm font-semibold text-brand-red"
              >
                {errores.autorizaDatos}
              </p>
            )}
          </div>

          <div className="mt-5">
            <div
              id="campo-turnstileToken"
              tabIndex={-1}
              aria-describedby={errorTurnstile ? "campo-turnstileToken-error" : undefined}
              className="min-h-[65px]"
            >
              <div ref={contenedorTurnstile} />
            </div>
            {falloTurnstile && (
              <p className="mt-1 text-sm font-semibold text-brand-red">
                No pudimos cargar la verificación. Recarga la página e intenta de nuevo.
              </p>
            )}
            {errorTurnstile && (
              <p
                id="campo-turnstileToken-error"
                className="mt-1 text-sm font-semibold text-brand-red"
              >
                {errorTurnstile}
              </p>
            )}
          </div>

          {/* Avisos asíncronos: la región existe siempre para que se anuncien. */}
          <div aria-live="polite" className="mt-4">
            {aviso && (
              <p
                role={aviso.carrito ? "alert" : undefined}
                className="font-semibold text-brand-red"
              >
                {aviso.texto}
                {aviso.carrito && (
                  <>
                    {" "}
                    <Link href="/carrito" className="underline underline-offset-2 hover:no-underline">
                      Revisa tu carrito.
                    </Link>
                  </>
                )}
              </p>
            )}
          </div>

          {faltaParaMinimo > 0 && (
            <p className="mt-4 font-semibold text-brand-red">
              El pago en línea es para compras desde {formatCOP(business.pagoEnLineaMinimo)} en
              productos. Te faltan {formatCOP(faltaParaMinimo)}.{" "}
              <Link
                href="/catalogo"
                className="py-3 text-primary underline underline-offset-2 hover:no-underline"
              >
                Seguir comprando
              </Link>
            </p>
          )}

          {hayProblemas && (
            <p className="mt-4 font-semibold text-brand-red">
              Hay productos que ya no están disponibles. Quítalos o ajústalos en el carrito para
              continuar.
            </p>
          )}

          <p className="mt-4 text-sm text-gray-text">
            {pagaEnLinea
              ? "Al confirmar, te llevamos a Mercado Pago para pagar con tarjeta, PSE u otros medios. Tienes 15 minutos para completar el pago."
              : "Al confirmar, te llevamos a WhatsApp para enviarte el link de pago. Tienes 24 horas para pagar."}
          </p>
          {/* En pestaña nueva para no perder lo escrito en el formulario. */}
          <p className="mt-2 text-sm text-gray-text">
            Al confirmar aceptas nuestras{" "}
            <Link
              href="/legal/terminos"
              target="_blank"
              rel="noopener"
              className="py-3 font-semibold text-primary underline underline-offset-2 hover:no-underline"
            >
              políticas de venta
            </Link>
          </p>
          <button
            type="submit"
            disabled={enviando || redirigiendo || hayProblemas || faltaParaMinimo > 0}
            className={`${botonPrincipal} mt-3`}
          >
            {redirigiendo ? (
              <>
                <Girando className="size-5" />
                Redirigiendo a Mercado Pago…
              </>
            ) : enviando ? (
              <>
                <Girando className="size-5" />
                Creando pedido…
              </>
            ) : pagaEnLinea ? (
              "Ir a pagar"
            ) : (
              "Confirmar pedido"
            )}
          </button>
        </section>
      </form>

      <aside
        aria-labelledby="resumen-checkout"
        // Fijo al bajar por el formulario, debajo del encabezado.
        className={`${tarjeta} lg:sticky lg:top-24`}
      >
        <h2 id="resumen-checkout" className="mb-3 text-xl font-bold text-primary">
          Resumen
        </h2>
        <ul className="divide-y divide-gray-line border-y border-gray-line">
          {filas.map((l) => (
            <li key={l.codigo} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{l.producto?.nombre ?? `Código ${l.codigo}`}</p>
                <p className="text-sm text-gray-text">
                  {[l.presentacion, l.aroma].filter(Boolean).join(" · ")}
                  {" · "}Cantidad: {l.cantidad}
                </p>
              </div>
              {l.estado === "ok" ? (
                <p className="shrink-0 font-bold tabular-nums">
                  <span className="sr-only">Subtotal: </span>
                  {formatCOP(l.subtotalCop as number)}
                </p>
              ) : (
                <p className="shrink-0 font-semibold text-brand-red">{AVISOS_LINEA[l.estado]}</p>
              )}
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <dt>Subtotal</dt>
            <dd className="font-semibold tabular-nums">{formatCOP(subtotalCop)}</dd>
          </div>
          {/* Fuera de las zonas no hay domicilio que mostrar. */}
          {!(domicilio && cotizacion.estado === "fuera_de_zonas") && (
            <div className="flex items-baseline justify-between gap-2">
              <dt>{envio ? "Flete" : domicilio ? "Domicilio" : "Recoges en tienda"}</dt>
              <dd className={`font-semibold ${claseCifra}`}>
                {envio ? "por coordinar" : domicilio ? resumenDomicilio.texto : formatCOP(0)}
              </dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-2 border-t border-gray-line pt-2">
            <dt className="font-semibold">Total</dt>
            <dd className={`text-2xl font-bold text-primary ${claseCifra}`}>
              {formatCOP(subtotalCop + (domicilio ? resumenDomicilio.valor : 0))}
            </dd>
          </div>
        </dl>
        <Link href="/carrito" className={`${enlace} mt-3`}>
          Modificar carrito
        </Link>
      </aside>
    </div>
  );
}

/** Línea y valor del domicilio en el resumen. Lo que se cobra lo calcula el servidor. */
function resumirDomicilio(c: Cotizacion, subtotalCop: number): { texto: string; valor: number } {
  const gratis = subtotalCop >= business.domicilioGratisDesde;
  switch (c.estado) {
    case "con_tarifa":
      return gratis
        ? { texto: "Gratis", valor: 0 }
        : { texto: formatCOP(c.tarifa), valor: c.tarifa };
    case "sin_cobertura":
      return { texto: "sin cobertura", valor: 0 };
    case "calculando":
      return { texto: "calculando…", valor: 0 };
    default:
      return { texto: "ubica tu dirección", valor: 0 };
  }
}

function OpcionEntrega({
  valor,
  seleccionada = false,
  onSeleccionar,
  titulo,
  detalle,
}: {
  valor: string;
  seleccionada?: boolean;
  onSeleccionar?: () => void;
  titulo: string;
  detalle: string;
}) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-4 ${
        seleccionada ? "border-primary bg-neutral ring-1 ring-primary" : "border-gray-line"
      }`}
    >
      <input
        type="radio"
        name="metodoEntrega"
        value={valor}
        checked={seleccionada}
        onChange={onSeleccionar}
        className="mt-1 size-5 shrink-0 accent-primary"
      />
      <span>
        <span className="block font-semibold">{titulo}</span>
        <span className="block text-sm text-gray-text">{detalle}</span>
      </span>
    </label>
  );
}

// ---------------------------------------------------------------------------
// Confirmación y esqueleto
// ---------------------------------------------------------------------------

function ConfirmacionPedido({ confirmacion }: { confirmacion: Confirmacion }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  // La confirmación empieza arriba aunque el pedido se enviara desde el final.
  useEffect(() => {
    window.scrollTo(0, 0);
    titulo.current?.focus({ preventScroll: true });
  }, []);

  const mensaje = mensajeWhatsappPedido(confirmacion);
  const entrega =
    confirmacion.metodo === "recoger_en_tienda"
      ? `Recoger en tienda (${business.address.street}, ${business.address.city})`
      : confirmacion.metodo === "domicilio"
        ? "Domicilio en Villavicencio"
        : `Envío a ${[confirmacion.ciudad, confirmacion.departamento].filter(Boolean).join(", ")}`;
  // Con domicilio cobrado el total ya lo incluye.
  const soloProductos = confirmacion.metodo !== "domicilio";

  return (
    <section
      data-confirmacion
      aria-labelledby="titulo-confirmacion"
      className="aparecer mx-auto max-w-xl rounded-2xl border border-gray-line bg-white p-6 text-center shadow-suave sm:p-8"
    >
      <CircleCheck aria-hidden="true" strokeWidth={1.5} className="mx-auto size-16 text-green-700" />
      <h2
        id="titulo-confirmacion"
        ref={titulo}
        tabIndex={-1}
        className="mt-4 text-2xl font-bold text-primary"
      >
        ¡Gracias por tu pedido!
      </h2>
      <p className="mt-1 text-lg tabular-nums">Pedido {confirmacion.numero} creado</p>
      <dl className="my-5 space-y-2 border-y border-gray-line py-4 text-left">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <dt>{soloProductos ? "Total en productos" : "Total"}</dt>
          <dd className="text-xl font-bold tabular-nums text-primary">
            {formatCOP(confirmacion.totalCop)}
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <dt>Entrega</dt>
          <dd className="font-semibold">{entrega}</dd>
        </div>
      </dl>
      <p className="mb-4 text-gray-text">
        Continúa en WhatsApp para recibir el link de pago. Tienes 24 horas para pagar.
      </p>
      <a href={whatsappUrl(mensaje)} className={`${botonPrincipal} pulsable`}>
        Continuar en WhatsApp
      </a>
      {/* Al salir de /checkout se descarta la confirmación (ver FormularioCheckout). */}
      <Link
        href="/"
        className="pulsable mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-md border border-primary bg-white px-5 font-semibold text-primary focus-visible:outline-primary"
      >
        Volver a la tienda
      </Link>
    </section>
  );
}

// Cubre la página mientras se crea el pedido, hasta que aparece la confirmación.
function CreandoPedido() {
  return (
    <div
      role="status"
      className="aparecer fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-white/95 px-4 text-center"
    >
      <Girando className="size-14 text-primary" />
      <p className="text-xl font-bold text-primary">Creando tu pedido…</p>
      <p className="text-gray-text">No cierres esta página.</p>
    </div>
  );
}

function Girando({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`motion-safe:animate-spin ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
    >
      <circle cx="12" cy="12" r="9" opacity="0.3" />
      <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
    </svg>
  );
}

function Esqueleto() {
  return (
    <div>
      <p role="status" className="sr-only">
        Cargando tu pedido
      </p>
      <div aria-hidden="true" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <Hueso key={i} className="h-40 rounded-lg" />
          ))}
        </div>
        <Hueso className="h-48 rounded-lg" />
      </div>
    </div>
  );
}
