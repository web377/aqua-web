// Texto exacto de content/legal/fuentes/datos.md convertido a estructura (la
// prueba datos.test.ts compara ambos). Todo cambio exige una versión nueva.
import type { LegalDoc } from "./types";

export const datos: LegalDoc = {
  slug: "datos",
  version: "1.1.0",
  effectiveDate: "2026-12-19",
  title: "Política de tratamiento de datos personales",
  intro: [
    {
      tipo: "parrafo",
      destacado: "Industrias Aqua",
      texto: " · Angélica María Gordillo · NIT 40332191\nCalle 37C # 24-12, Villavicencio, Meta · web@aquasuministros.com",
    },
    {
      tipo: "parrafo",
      texto: "Esta política explica qué datos personales recolectamos, para qué los usamos, con quién los compartimos y cómo puedes conocerlos, corregirlos o pedir que los borremos.",
    },
  ],
  sections: [
    {
      id: "responsable-del-tratamiento",
      nivel: 2,
      titulo: "1. Responsable del tratamiento",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Angélica María Gordillo, persona natural identificada con NIT 40332191, que opera con los nombres comerciales Industrias Aqua y Aqua Suministros, con domicilio en Villavicencio, Meta, dirección Calle 37C # 24-12, correo electrónico web@aquasuministros.com y teléfono 310 234 1442, es la responsable del tratamiento de los datos personales que se recolectan a través del sitio aquasuministros.com y de sus canales de atención.",
        },
      ],
    },
    {
      id: "marco-legal",
      nivel: 2,
      titulo: "2. Marco legal",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Esta política se adopta en cumplimiento de la Ley 1581 de 2012, el Decreto 1074 de 2015 (capítulo 25) y las demás normas que los modifiquen o complementen.",
        },
      ],
    },
    {
      id: "definiciones",
      nivel: 2,
      titulo: "3. Definiciones",
      bloques: [
        {
          tipo: "lista",
          elementos: [
            "Titular: la persona natural cuyos datos personales son tratados.",
            "Dato personal: cualquier información vinculada o que pueda asociarse a una persona natural determinada o determinable.",
            "Tratamiento: cualquier operación sobre datos personales, como su recolección, almacenamiento, uso, circulación o supresión.",
            "Responsable: quien decide sobre la base de datos y el tratamiento.",
            "Encargado: quien realiza el tratamiento por cuenta del responsable.",
            "Autorización: consentimiento previo, expreso e informado del titular.",
          ],
        },
      ],
    },
    {
      id: "datos-que-recolectamos",
      nivel: 2,
      titulo: "4. Datos que recolectamos",
      bloques: [
        {
          tipo: "parrafo",
          destacado: "Pedidos.",
          texto: " Nombre completo, tipo y número de documento de identidad, correo electrónico, teléfono, dirección de entrega con sus indicaciones, productos pedidos e historial de pedidos.",
        },
        {
          tipo: "parrafo",
          destacado: "Domicilio en Villavicencio.",
          texto: " El punto de entrega que marcas en el mapa, usado para calcular la zona y el costo del domicilio y para que el domiciliario llegue a tu dirección.",
        },
        {
          tipo: "parrafo",
          destacado: "Cuenta de cliente.",
          texto: " Correo electrónico, los datos personales y las direcciones que decidas guardar en tu cuenta, con su punto en el mapa cuando son de Villavicencio, y tus pedidos asociados.",
        },
        {
          tipo: "parrafo",
          destacado: "Peticiones, quejas y reclamos.",
          texto: " Nombre, documento, datos de contacto y el contenido de la solicitud.",
        },
        {
          tipo: "parrafo",
          destacado: "WhatsApp.",
          texto: " Nombre, número de teléfono y la información que compartas en la conversación.",
        },
        {
          tipo: "parrafo",
          destacado: "Navegación en el sitio.",
          texto: " Solo si aceptas las cookies de analítica: identificadores de cookie, páginas visitadas, tipo de dispositivo y navegador, y ubicación aproximada a nivel de ciudad. Estos datos no incluyen tu nombre, pero sí identificadores asociados a tu navegador.",
        },
        {
          tipo: "parrafo",
          texto: "No solicitamos datos sensibles ni datos de niños, niñas o adolescentes a través del sitio.",
        },
      ],
    },
    {
      id: "finalidades",
      nivel: 2,
      titulo: "5. Finalidades",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Tratamos los datos para:",
        },
        {
          tipo: "lista",
          elementos: [
            "Recibir, confirmar, preparar y entregar tus pedidos, o tenerlos listos para recoger en la tienda.",
            "Calcular el costo del domicilio según tu ubicación.",
            "Confirmar pagos y comunicarnos contigo sobre tu pedido por correo, teléfono o WhatsApp.",
            "Emitir facturas y cumplir obligaciones contables y tributarias.",
            "Gestionar cambios, devoluciones, garantías, retractos y reversiones de pago.",
            "Administrar tu cuenta de cliente y permitirte consultar tus pedidos.",
            "Atender consultas, cotizaciones y peticiones, quejas y reclamos.",
            "Analizar de forma agregada el uso del sitio para mejorarlo, solo si aceptaste las cookies de analítica.",
          ],
        },
        {
          tipo: "parrafo",
          texto: "No vendemos ni cedemos tus datos a terceros con fines comerciales. Si queremos usarlos para una finalidad distinta, te pediremos una nueva autorización.",
        },
      ],
    },
    {
      id: "autorizacion",
      nivel: 2,
      titulo: "6. Autorización",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Obtenemos tu autorización antes de tratar tus datos, por alguno de estos medios:",
        },
        {
          tipo: "lista",
          elementos: [
            "Pedidos, cuenta de cliente y peticiones: con una casilla, sin marcar por defecto, junto al formulario.",
            "Cookies de analítica: con el botón de aceptación del aviso de cookies.",
            "WhatsApp: al escribirnos y continuar la conversación después del mensaje con el enlace a esta política. El silencio no se entiende como autorización.",
          ],
        },
        {
          tipo: "parrafo",
          texto: "Conservamos prueba de cada autorización con la fecha y el medio por el que se otorgó. Con la fecha se identifica la versión de esta política vigente en ese momento, porque guardamos todas sus versiones.",
        },
      ],
    },
    {
      id: "tus-derechos",
      nivel: 2,
      titulo: "7. Tus derechos",
      bloques: [
        {
          tipo: "parrafo",
          texto: "De acuerdo con el artículo 8 de la Ley 1581 de 2012, tienes derecho a:",
        },
        {
          tipo: "lista",
          elementos: [
            "Conocer, actualizar y rectificar tus datos personales.",
            "Solicitar prueba de la autorización otorgada.",
            "Ser informado sobre el uso que se ha dado a tus datos.",
            "Presentar quejas ante la Superintendencia de Industria y Comercio, después de haber agotado el trámite de consulta o reclamo ante nosotros.",
            "Revocar la autorización y solicitar la supresión de tus datos, cuando no exista un deber legal o contractual de conservarlos.",
            "Acceder de forma gratuita a tus datos personales.",
          ],
        },
      ],
    },
    {
      id: "proveedores-que-tratan-datos-por-nuestra-cuenta",
      nivel: 2,
      titulo: "8. Proveedores que tratan datos por nuestra cuenta",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Para operar el sitio usamos proveedores que tratan datos por nuestra cuenta (encargados):",
        },
        {
          tipo: "lista",
          elementos: [
            "Vercel: alojamiento del sitio.",
            "Supabase: base de datos de pedidos, cuentas de cliente y solicitudes.",
            "Google: envío de los correos del sitio, mapa y ubicación del domicilio (Google Maps Platform) y estadísticas de uso (Google Analytics, solo con cookies aceptadas).",
            "Cloudflare: verificación de que los formularios los envía una persona y no un programa automático.",
            "Meta: conversaciones por WhatsApp y publicaciones de Instagram que se muestran en el sitio, solo con cookies aceptadas.",
            "Ribisoft: facturación electrónica.",
            "Mercado Pago: procesamiento de los pagos en línea. Recibe el nombre, el documento, el correo y el celular del comprador, y los datos de pago que el comprador ingresa directamente en su plataforma.",
          ],
        },
        {
          tipo: "parrafo",
          texto: "Algunos de estos proveedores almacenan la información en servidores ubicados fuera de Colombia. En esos casos hay una transmisión internacional de datos a encargados, que solo pueden usarlos para prestarnos su servicio. Al autorizar esta política aceptas esa transmisión.",
        },
      ],
    },
    {
      id: "responsable-de-atender-tus-solicitudes",
      nivel: 2,
      titulo: "9. Responsable de atender tus solicitudes",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Angélica María Gordillo atiende las consultas y reclamos sobre datos personales en el correo web@aquasuministros.com y el teléfono 310 234 1442. También puedes presentarlos en la sección de peticiones, quejas y reclamos del sitio.",
        },
      ],
    },
    {
      id: "como-ejercer-tus-derechos",
      nivel: 2,
      titulo: "10. Cómo ejercer tus derechos",
      bloques: [
        {
          tipo: "parrafo",
          destacado: "Consultas",
          texto: " (conocer qué datos tenemos y cómo los usamos). Escribe a web@aquasuministros.com con tu nombre, tu documento de identidad y la consulta. Respondemos en un máximo de diez (10) días hábiles contados desde el día siguiente a su recibo. Si no es posible responder en ese plazo, te informamos el motivo y la nueva fecha, que no superará cinco (5) días hábiles adicionales.",
        },
        {
          tipo: "parrafo",
          destacado: "Reclamos",
          texto: " (corregir, actualizar o suprimir datos, o revocar la autorización). Escribe a web@aquasuministros.com con tu nombre y documento, la descripción de los hechos, la dirección de respuesta y los documentos de soporte. Si el reclamo está incompleto, te pedimos completarlo dentro de los cinco (5) días hábiles siguientes; si pasan dos (2) meses sin respuesta, se entiende que desististe. Los reclamos completos se responden en un máximo de quince (15) días hábiles contados desde el día siguiente a su recibo. Si no es posible responder en ese plazo, te informamos el motivo y la nueva fecha, que no superará ocho (8) días hábiles adicionales.",
        },
        {
          tipo: "parrafo",
          texto: "Las solicitudes también pueden presentarlas los causahabientes del titular, su representante o apoderado, acreditando esa calidad.",
        },
      ],
    },
    {
      id: "seguridad",
      nivel: 2,
      titulo: "11. Seguridad",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Protegemos los datos con conexión cifrada (HTTPS) en todo el sitio, acceso restringido a las bases de datos, sesiones en cookies seguras y credenciales fuera del código. Los datos personales no se escriben en los registros del sistema ni viajan en las direcciones web del sitio.",
        },
      ],
    },
    {
      id: "vigencia-y-conservacion",
      nivel: 2,
      titulo: "12. Vigencia y conservación",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Esta política rige desde el 5 de diciembre de 2026. Conservamos los datos mientras dure la relación comercial y hasta dos (2) años después del último pedido o contacto, salvo que una norma exija conservarlos por más tiempo, como ocurre con la información contable y tributaria.",
        },
      ],
    },
    {
      id: "cambios-a-esta-politica",
      nivel: 2,
      titulo: "13. Cambios a esta política",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Cualquier cambio sustancial en esta política se informará en el sitio antes de aplicarse. Si el cambio afecta la finalidad del tratamiento, pediremos una nueva autorización.",
        },
      ],
    },
  ],
};
