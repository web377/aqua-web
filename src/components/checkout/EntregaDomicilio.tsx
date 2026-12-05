"use client";

// Dirección del domicilio en Villavicencio: sugerencias de Places API (New), mapa
// con pin arrastrable y cotización de la zona. Se monta solo cuando el comprador
// elige Domicilio, así Google Maps no se carga al abrir la página. La dirección y
// las coordenadas viajan en el cuerpo (POST) y no se registran.

import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { business } from "@content/business";
import {
  cargarGoogleMaps,
  type Librerias,
  type Mapa,
  type Marcador,
  type Prediccion,
  type Punto,
} from "@/lib/domicilio/google-maps";
import { dentroDeVillavicencio, LIMITES_VILLAVICENCIO } from "@/lib/domicilio/limites";
import { formatCOP } from "@/lib/format";

const CENTRO_VILLAVICENCIO: Punto = { lat: 4.142, lng: -73.6266 };
const ZOOM_CIUDAD = 12;
const ZOOM_CASA = 17;
const FUERA_DE_LA_CIUDAD = "Esa dirección no está en Villavicencio.";
const MINIMO_CARACTERES = 3;
const PAUSA_SUGERENCIAS_MS = 300;

// ---------------------------------------------------------------------------
// Cotización
// ---------------------------------------------------------------------------

export type Cotizacion =
  | { estado: "sin_punto" | "calculando" | "error" | "fuera_de_villavicencio" }
  | { estado: "con_tarifa"; tarifa: number }
  | { estado: "fuera_de_zonas" | "sin_cobertura" };

/**
 * Consulta /api/domicilio/cotizar para el punto. Es solo para mostrar: al crear el
 * pedido el servidor vuelve a calcular la zona y la tarifa.
 */
export function useCotizacion(punto: Punto | null) {
  const [resultado, setResultado] = useState<{ clave: string; cotizacion: Cotizacion } | null>(
    null,
  );
  const [intento, setIntento] = useState(0);
  const lat = punto?.lat;
  const lng = punto?.lng;
  const clave = punto ? `${lat},${lng},${intento}` : "";

  useEffect(() => {
    if (!clave) return;
    const controlador = new AbortController();
    const guardar = (cotizacion: Cotizacion) => setResultado({ clave, cotizacion });
    fetch("/api/domicilio/cotizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat, lng }),
      cache: "no-store",
      signal: controlador.signal,
    })
      .then(async (r) => {
        // 400: el punto está fuera del área de Villavicencio.
        if (r.status === 400) return guardar({ estado: "fuera_de_villavicencio" });
        if (!r.ok) return guardar({ estado: "error" });
        guardar((await r.json()) as Cotizacion);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        guardar({ estado: "error" });
      });
    return () => controlador.abort();
  }, [clave, lat, lng]);

  const cotizacion: Cotizacion = !clave
    ? { estado: "sin_punto" }
    : resultado?.clave === clave
      ? resultado.cotizacion
      : { estado: "calculando" };

  return { cotizacion, reintentar: useCallback(() => setIntento((n) => n + 1), []) };
}

function textoCotizacion(c: Cotizacion, subtotalCop: number): string {
  const umbral = formatCOP(business.domicilioGratisDesde);
  switch (c.estado) {
    case "calculando":
      return "Calculando el domicilio…";
    case "con_tarifa":
      return subtotalCop >= business.domicilioGratisDesde
        ? "Domicilio gratis"
        : `Valor del domicilio: ${formatCOP(c.tarifa)}`;
    case "fuera_de_zonas":
      return `El costo del domicilio se coordina por WhatsApp. Es gratis en compras desde ${umbral}.`;
    case "sin_cobertura":
      return "En esta zona no tenemos domicilio. Puedes recoger tu pedido en la tienda.";
    case "fuera_de_villavicencio":
      return "Ese punto está fuera de Villavicencio. Para otras ciudades elige Envío a otra ciudad.";
    case "error":
      return "No pudimos calcular el domicilio.";
    case "sin_punto":
      return "";
  }
}

// ---------------------------------------------------------------------------
// Componente
// ---------------------------------------------------------------------------

export function EntregaDomicilio({
  direccion,
  punto,
  puntoManual,
  cotizacion,
  subtotalCop,
  errorDireccion,
  errorUbicacion,
  claseCampo,
  turnstileToken,
  reiniciarTurnstile,
  onEscribir,
  onPunto,
  onReintentar,
}: {
  direccion: string;
  punto: Punto | null;
  /** El comprador puso el pin a mano en el mapa. */
  puntoManual: boolean;
  cotizacion: Cotizacion;
  subtotalCop: number;
  errorDireccion?: string;
  errorUbicacion?: string;
  claseCampo: string;
  turnstileToken: string;
  reiniciarTurnstile: () => void;
  /** Texto escrito a mano: un punto que salió de ese texto deja de valer. */
  onEscribir: (direccion: string) => void;
  /** Punto nuevo; con "direccion" si además se eligió una sugerencia. */
  onPunto: (punto: Punto, origen: { manual: boolean; direccion?: string }) => void;
  onReintentar: () => void;
}) {
  const [librerias, setLibrerias] = useState<Librerias | null>(null);
  const [falloMapa, setFalloMapa] = useState(false);
  const [sugerencias, setSugerencias] = useState<Prediccion[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(-1);
  const [ubicando, setUbicando] = useState(false);
  const [aviso, setAviso] = useState("");

  const contenedorMapa = useRef<HTMLDivElement>(null);
  const mapa = useRef<{ mapa: Mapa; marcador: Marcador | null } | null>(null);
  // Una sesión de Places agrupa lo escrito y la sugerencia elegida (se cobra una).
  const sesion = useRef<object | null>(null);
  // Cada consulta toma un turno: las respuestas viejas se descartan.
  const turno = useRef(0);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  // El mapa se crea una vez: sus eventos leen aquí lo último que se renderizó.
  const actual = useRef({ punto, puntoManual, onPunto });

  useEffect(() => {
    actual.current = { punto, puntoManual, onPunto };
  }, [punto, puntoManual, onPunto]);

  useEffect(() => {
    let activo = true;
    // Google llama a esta función si rechaza la llave (dominio o API no permitidos).
    (window as Window & { gm_authFailure?: () => void }).gm_authFailure = () => {
      if (activo) setFalloMapa(true);
    };
    cargarGoogleMaps().then(
      (l) => activo && setLibrerias(l),
      () => activo && setFalloMapa(true),
    );
    return () => {
      activo = false;
      clearTimeout(espera.current);
    };
  }, []);

  // Toque en el mapa o pin arrastrado: no cambia el texto de la dirección.
  const marcar = useCallback((lat: number, lng: number) => {
    const { punto: anterior, onPunto: avisarPunto } = actual.current;
    if (!dentroDeVillavicencio(lat, lng)) {
      setAviso(FUERA_DE_LA_CIUDAD);
      // El pin arrastrado fuera vuelve a donde estaba.
      if (anterior) mapa.current?.marcador?.setPosition(anterior);
      return;
    }
    // Una respuesta pendiente (sugerencia o Ubicar) ya no debe mover el pin.
    turno.current += 1;
    setAviso("");
    avisarPunto({ lat, lng }, { manual: true });
  }, []);

  // El mapa se ve desde que se elige Domicilio, todavía sin pin.
  useEffect(() => {
    if (!librerias || !contenedorMapa.current || mapa.current) return;
    const nuevo = new librerias.Map(contenedorMapa.current, {
      center: actual.current.punto ?? CENTRO_VILLAVICENCIO,
      zoom: actual.current.punto ? ZOOM_CASA : ZOOM_CIUDAD,
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: false,
      // Tocar un comercio del mapa pone el pin en vez de abrir su ficha.
      clickableIcons: false,
      // Con un dedo se sigue desplazando la página, no el mapa.
      gestureHandling: "cooperative",
    });
    nuevo.addListener("click", (e) => {
      if (e.latLng) marcar(e.latLng.lat(), e.latLng.lng());
    });
    mapa.current = { mapa: nuevo, marcador: null };
  }, [librerias, marcar]);

  useEffect(() => {
    const m = mapa.current;
    if (!librerias || !m) return;
    if (!punto) {
      m.marcador?.setMap(null);
      return;
    }
    if (!m.marcador) {
      const marcador = new librerias.Marker({
        position: punto,
        draggable: true,
        title: "Punto de entrega. Arrástralo para ajustarlo.",
      });
      marcador.addListener("dragend", () => {
        const p = marcador.getPosition();
        if (p) marcar(p.lat(), p.lng());
      });
      m.marcador = marcador;
    }
    m.marcador.setPosition(punto);
    m.marcador.setMap(m.mapa);
    // Solo se acerca cuando el punto no lo puso el comprador sobre el mapa.
    if (!actual.current.puntoManual) {
      m.mapa.panTo(punto);
      m.mapa.setZoom(ZOOM_CASA);
    }
  }, [librerias, punto, marcar]);

  function cerrar() {
    setAbierto(false);
    setActiva(-1);
  }

  function descartarSugerencias() {
    clearTimeout(espera.current);
    turno.current += 1;
    setSugerencias([]);
    cerrar();
  }

  function escribir(valor: string) {
    onEscribir(valor);
    setAviso("");
    clearTimeout(espera.current);
    const consulta = valor.trim();
    const mio = ++turno.current;
    setActiva(-1);
    if (!librerias || consulta.length < MINIMO_CARACTERES) {
      setSugerencias([]);
      cerrar();
      return;
    }
    setAbierto(true);
    espera.current = setTimeout(() => {
      sesion.current ??= new librerias.AutocompleteSessionToken();
      librerias.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: consulta,
        includedRegionCodes: ["co"],
        locationRestriction: LIMITES_VILLAVICENCIO,
        language: "es",
        region: "co",
        sessionToken: sesion.current,
      }).then(
        ({ suggestions }) => {
          if (mio !== turno.current) return;
          setSugerencias(suggestions.flatMap((s) => s.placePrediction ?? []));
        },
        // Sin sugerencias queda el botón "Ubicar en el mapa".
        () => mio === turno.current && setSugerencias([]),
      );
    }, PAUSA_SUGERENCIAS_MS);
  }

  async function elegir(prediccion: Prediccion) {
    descartarSugerencias();
    const mio = turno.current;
    const texto = prediccion.text.toString().slice(0, 200);
    setAviso("");
    try {
      const lugar = prediccion.toPlace();
      await lugar.fetchFields({ fields: ["location"] });
      sesion.current = null;
      if (mio !== turno.current) return;
      if (!lugar.location) throw new Error("sin_ubicacion");
      const lat = lugar.location.lat();
      const lng = lugar.location.lng();
      // Fuera del área no se toca ni el pin ni lo escrito.
      if (!dentroDeVillavicencio(lat, lng)) return setAviso(FUERA_DE_LA_CIUDAD);
      onPunto({ lat, lng }, { manual: false, direccion: texto });
    } catch {
      if (mio !== turno.current) return;
      onEscribir(texto);
      setAviso("No pudimos ubicar esa sugerencia. Usa el botón Ubicar o marca el mapa.");
    }
  }

  async function ubicar() {
    if (ubicando) return;
    descartarSugerencias();
    const mio = turno.current;
    const texto = direccion.trim();
    if (texto.length < 5) {
      setAviso("Escribe la dirección completa para ubicarla.");
      return;
    }
    if (!turnstileToken) {
      setAviso("Completa la verificación del final del formulario y vuelve a intentarlo.");
      return;
    }
    setUbicando(true);
    setAviso("");
    let mensaje = "";
    try {
      const r = await fetch("/api/domicilio/ubicar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direccion: texto, turnstileToken }),
        cache: "no-store",
      });
      if (r.ok) {
        const p = (await r.json()) as Punto;
        // Si mientras tanto se cambió la dirección, este punto ya no sirve.
        if (mio === turno.current) onPunto({ lat: p.lat, lng: p.lng }, { manual: false });
      } else if (r.status === 404) {
        mensaje =
          "No encontramos esa dirección en Villavicencio. Agrega el barrio o elige una sugerencia.";
      } else if (r.status === 403) {
        mensaje = "No pudimos verificar la solicitud. Intenta de nuevo.";
      } else {
        mensaje = "No pudimos ubicar la dirección. Intenta de nuevo.";
      }
    } catch {
      mensaje = "No pudimos ubicar la dirección. Intenta de nuevo.";
    }
    // Un token sirve una sola vez; el pedido necesitará otro.
    reiniciarTurnstile();
    setUbicando(false);
    setAviso(mensaje);
  }

  const expandido = abierto && sugerencias.length > 0;
  const marcada = activa < sugerencias.length ? activa : -1;

  function alPresionarTecla(evento: React.KeyboardEvent<HTMLInputElement>) {
    if (evento.nativeEvent.isComposing) return;
    if ((evento.key === "ArrowDown" || evento.key === "ArrowUp") && sugerencias.length > 0) {
      evento.preventDefault();
      if (!abierto) return setAbierto(true);
      const paso = evento.key === "ArrowDown" ? 1 : -1;
      const total = sugerencias.length;
      setActiva(marcada < 0 ? (paso === 1 ? 0 : total - 1) : (marcada + paso + total) % total);
    } else if (evento.key === "Enter") {
      // En este campo Enter ubica la dirección; no envía el pedido.
      evento.preventDefault();
      if (expandido && marcada >= 0) void elegir(sugerencias[marcada]);
      else void ubicar();
    } else if (evento.key === "Escape" && expandido) {
      evento.preventDefault();
      cerrar();
    }
  }

  const describir = errorDireccion ? "campo-direccion-error" : undefined;
  const mensaje = textoCotizacion(cotizacion, subtotalCop);
  const alerta =
    cotizacion.estado === "sin_cobertura" ||
    cotizacion.estado === "fuera_de_villavicencio" ||
    cotizacion.estado === "error";

  return (
    <div className="space-y-4">
      <p>
        <span className="font-semibold text-ink">Ciudad:</span> Villavicencio
      </p>

      <div>
        <label htmlFor="campo-direccion" className="mb-1 block font-semibold text-ink">
          Dirección
        </label>
        <div className="relative">
          <input
            id="campo-direccion"
            name="direccion"
            type="text"
            autoComplete="off"
            maxLength={200}
            value={direccion}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={expandido}
            aria-controls="direccion-sugerencias"
            aria-activedescendant={marcada >= 0 ? `direccion-opcion-${marcada}` : undefined}
            aria-invalid={Boolean(errorDireccion)}
            aria-describedby={describir}
            onChange={(e) => escribir(e.target.value)}
            onKeyDown={alPresionarTecla}
            onBlur={cerrar}
            className={claseCampo}
          />
          <div
            hidden={!expandido}
            // Evita que el campo pierda el foco al pulsar sobre las sugerencias.
            onMouseDown={(e) => e.preventDefault()}
            className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-md border border-gray-line bg-white shadow-lg"
          >
            <ul id="direccion-sugerencias" role="listbox" aria-label="Direcciones sugeridas">
              {sugerencias.map((s, i) => (
                <li
                  key={s.placeId}
                  id={`direccion-opcion-${i}`}
                  role="option"
                  aria-selected={i === marcada}
                  onClick={() => void elegir(s)}
                  onMouseMove={() => setActiva(i)}
                  className={`flex min-h-11 cursor-pointer items-center px-3 py-2 wrap-anywhere ${
                    i === marcada ? "bg-neutral ring-2 ring-inset ring-primary" : ""
                  }`}
                >
                  {s.text.toString()}
                </li>
              ))}
            </ul>
            {/* Google exige atribuir las sugerencias que se muestran. */}
            <p translate="no" className="border-t border-gray-line px-3 py-1 text-right text-xs text-gray-text">
              Google Maps
            </p>
          </div>
        </div>
        {errorDireccion && (
          <p id="campo-direccion-error" className="mt-1 text-sm font-semibold text-brand-red">
            {errorDireccion}
          </p>
        )}
      </div>

      <div>
        <button
          type="button"
          onClick={() => void ubicar()}
          disabled={ubicando}
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-primary px-4 font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-80"
        >
          <MapPin aria-hidden="true" className="size-5" />
          {ubicando ? "Ubicando…" : "Ubicar en el mapa"}
        </button>
        <div aria-live="polite">
          {aviso && <p className="mt-2 text-sm font-semibold text-brand-red">{aviso}</p>}
          {falloMapa && (
            <p className="mt-2 text-sm text-gray-text">
              No pudimos cargar el mapa ni las sugerencias.
            </p>
          )}
        </div>
      </div>

      <div
        id="campo-ubicacion"
        role="group"
        tabIndex={-1}
        aria-label="Mapa para marcar tu ubicación"
        aria-describedby={errorUbicacion ? "campo-ubicacion-error" : undefined}
      >
        <div hidden={falloMapa}>
          <div
            ref={contenedorMapa}
            className={`h-64 w-full overflow-hidden rounded-lg border bg-neutral sm:h-72 ${
              errorUbicacion ? "border-brand-red" : "border-gray-line"
            }`}
          />
          <p className="mt-2 text-sm text-gray-text">
            Si tu dirección no aparece, marca tu casa tocando el mapa.
          </p>
        </div>
        {errorUbicacion && (
          <p id="campo-ubicacion-error" className="mt-1 text-sm font-semibold text-brand-red">
            {errorUbicacion}
          </p>
        )}
      </div>

      <div aria-live="polite">
        {mensaje && (
          <p className={`rounded-md bg-neutral p-3 font-semibold ${alerta ? "text-brand-red" : "text-ink"}`}>
            {mensaje}
          </p>
        )}
        {cotizacion.estado === "error" && (
          <button
            type="button"
            onClick={onReintentar}
            className="mt-2 inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:no-underline"
          >
            Reintentar
          </button>
        )}
      </div>
    </div>
  );
}
