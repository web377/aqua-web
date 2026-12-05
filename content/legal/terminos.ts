// Texto exacto de content/legal/fuentes/terminos.md convertido a estructura (la
// prueba terminos.test.ts compara ambos). Todo cambio exige una versión nueva.
import type { LegalDoc } from "./types";

export const terminos: LegalDoc = {
  slug: "terminos",
  version: "1.0.0",
  effectiveDate: "2026-12-05",
  title: "Políticas de venta, envíos, cambios, devoluciones y garantías",
  intro: [
    {
      tipo: "parrafo",
      destacado: "Industrias Aqua",
      texto: " · Angélica María Gordillo · NIT 40332191\nCalle 37C # 24-12, Villavicencio, Meta · web@aquasuministros.com",
    },
    {
      tipo: "parrafo",
      texto: "En Industrias Aqua trabajamos para ofrecer productos de calidad para el hogar, el aseo institucional, las piscinas, el sector automotriz y diferentes necesidades comerciales. Nuestro compromiso es brindar información clara, atención oportuna y una experiencia de compra confiable.",
    },
    {
      tipo: "parrafo",
      texto: "Las siguientes políticas aplican a las compras realizadas a través de nuestra página web y a las condiciones comerciales que correspondan a cada operación, sin perjuicio de los derechos establecidos en la legislación colombiana.",
    },
  ],
  sections: [
    {
      id: "modalidades-de-compra",
      nivel: 2,
      titulo: "1. Modalidades de compra",
      bloques: [
        {
          tipo: "parrafo",
          destacado: "Compras al detal:",
          texto: " los clientes podrán consultar los productos disponibles en nuestra página web, conocer sus características y precios, y realizar sus pedidos mediante los mecanismos de compra habilitados.",
        },
        {
          tipo: "parrafo",
          destacado: "Compras al por mayor:",
          texto: " las empresas, distribuidores, establecimientos comerciales y clientes institucionales podrán solicitar cotizaciones y atención personalizada a través de nuestro canal oficial de WhatsApp. Allí se informarán los precios por volumen, cantidades mínimas, disponibilidad, condiciones de pago y entrega, cuando corresponda.",
        },
        {
          tipo: "parrafo",
          texto: "Las condiciones especiales de las ventas al por mayor deberán ser informadas y aceptadas antes de confirmar el pedido.",
        },
      ],
    },
    {
      id: "precios-y-disponibilidad",
      nivel: 2,
      titulo: "2. Precios y disponibilidad",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Los precios publicados en la página web estarán expresados en pesos colombianos e incluirán los impuestos aplicables, según corresponda. Los costos de envío u otros cargos adicionales se informarán de manera clara antes de finalizar la compra.",
        },
        {
          tipo: "parrafo",
          texto: "La disponibilidad de los productos estará sujeta al inventario existente. Si un producto adquirido no se encuentra disponible, informaremos oportunamente al cliente y le indicaremos las alternativas legalmente procedentes.",
        },
        {
          tipo: "parrafo",
          texto: "Las cotizaciones al por mayor tendrán la vigencia que se indique en cada propuesta comercial.",
        },
      ],
    },
    {
      id: "confirmacion-y-pago-de-pedidos",
      nivel: 2,
      titulo: "3. Confirmación y pago de pedidos",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Los pedidos estarán sujetos a la verificación de los datos suministrados por el cliente, la disponibilidad del producto y la confirmación del pago cuando corresponda.",
        },
        {
          tipo: "parrafo",
          texto: "El cliente deberá verificar las cantidades, referencias, presentaciones, dirección de entrega y demás datos antes de confirmar su pedido.",
        },
        {
          tipo: "parrafo",
          texto: "Los medios de pago disponibles serán los informados en la página web al momento de la compra.",
        },
        {
          tipo: "parrafo",
          texto: "En las ventas a crédito previamente autorizadas, el cliente deberá cumplir las condiciones de pago acordadas. Los intereses de mora que resulten procedentes se liquidarán dentro de los límites legales vigentes.",
        },
      ],
    },
    {
      id: "envios-y-entregas",
      nivel: 2,
      titulo: "4. Envíos y entregas",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Los pedidos se enviarán a la dirección indicada por el cliente, conforme a la cobertura disponible y al plazo de entrega informado antes de finalizar la compra.",
        },
        {
          tipo: "parrafo",
          texto: "Los costos de envío, cuando apliquen, serán comunicados previamente.",
        },
        {
          tipo: "parrafo",
          texto: "El cliente deberá suministrar información completa y correcta para la entrega. Si se presentan novedades por direcciones incorrectas, ausencia del destinatario u otras circunstancias que impidan la entrega, nos comunicaremos con el cliente para gestionar una solución.",
        },
        {
          tipo: "parrafo",
          texto: "Si se presenta un retraso, falta de disponibilidad o incumplimiento del plazo de entrega, se atenderá la situación de acuerdo con las condiciones informadas y los derechos establecidos en la legislación aplicable.",
        },
      ],
    },
    {
      id: "domicilios-en-villavicencio",
      nivel: 3,
      titulo: "Domicilios en Villavicencio",
      bloques: [
        {
          tipo: "lista",
          elementos: [
            "Domicilio gratis por compras superiores a $150.000 en los días de rutas asignadas. No aplica para mayoristas.",
            "Las entregas se realizan solo en días hábiles.",
            "Si su pedido es extraruta, debe ser realizado y confirmado antes de las 2:00 p. m. y será entregado al día hábil siguiente. Si lo realiza después de las 2:00 p. m., será entregado a los dos días hábiles siguientes.",
            "En compras que no tienen domicilio gratis, el costo del domicilio depende de la zona de entrega y se muestra antes de finalizar la compra.",
            "En algunas zonas no hay servicio de domicilio. En ese caso, el pedido se recoge en nuestra tienda de la Calle 37C # 24-12.",
            "Horario de atención: lunes a viernes de 8:00 a. m. a 5:00 p. m. y sábados de 8:00 a. m. a 12:00 m.",
          ],
        },
      ],
    },
    {
      id: "envios-a-otras-ciudades",
      nivel: 3,
      titulo: "Envíos a otras ciudades",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Los envíos fuera de Villavicencio se realizan por la transportadora que elija el cliente. El valor del flete está a cargo del cliente y se coordina por WhatsApp una vez confirmado el pago.",
        },
      ],
    },
    {
      id: "cambios-voluntarios",
      nivel: 2,
      titulo: "5. Cambios voluntarios",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Los cambios por motivos diferentes a defectos del producto o incumplimientos de la compra son voluntarios. Industrias Aqua los ofrece en estas condiciones:",
        },
        {
          tipo: "lista",
          elementos: [
            "Se solicitan dentro de los diez (10) días calendario siguientes a la entrega del producto.",
            "El producto está en su empaque original, con sus sellos y accesorios, y sin manipular.",
            "Se presenta la factura o el número de pedido.",
            "El cambio se hace por otro producto o por un bono por el valor pagado por el producto. El cambio voluntario no da lugar a devolución de dinero.",
          ],
        },
        {
          tipo: "parrafo",
          texto: "Estas condiciones no limitarán los derechos legales del cliente por garantía, retracto, entrega incorrecta u otras situaciones protegidas por la ley.",
        },
        {
          tipo: "parrafo",
          texto: "La devolución del dinero sí procede en los casos previstos por la ley, como el derecho de retracto (sección 6), la garantía legal (sección 7) y la reversión del pago (sección 10).",
        },
      ],
    },
    {
      id: "derecho-de-retracto",
      nivel: 2,
      titulo: "6. Derecho de retracto",
      bloques: [
        {
          tipo: "parrafo",
          texto: "En las compras realizadas por internet, el consumidor podrá ejercer el derecho de retracto dentro de los cinco (5) días hábiles siguientes a la entrega del producto, siempre que la operación esté comprendida en la ley y se cumplan sus requisitos.",
        },
        {
          tipo: "parrafo",
          texto: "Para ejercerlo, el cliente deberá comunicar su decisión a través de nuestros canales oficiales y devolver el producto en las condiciones exigidas legalmente. Los costos de transporte de la devolución estarán a cargo del consumidor cuando así lo establezca la ley.",
        },
        {
          tipo: "parrafo",
          texto: "El derecho de retracto tiene excepciones legales, entre ellas determinados bienes que no puedan ser devueltos por su naturaleza, puedan deteriorarse o caducar rápidamente y bienes de uso personal, entre otros casos previstos legalmente.",
        },
        {
          tipo: "parrafo",
          texto: "Cuando proceda el retracto, Industrias Aqua realizará la devolución del dinero dentro del plazo legal aplicable y conforme al procedimiento correspondiente. No se sustituirá obligatoriamente el reembolso por un bono o saldo a favor cuando la ley exija devolver el dinero.",
        },
      ],
    },
    {
      id: "garantia-legal",
      nivel: 2,
      titulo: "7. Garantía legal",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Los productos comercializados por Industrias Aqua estarán sujetos a la garantía legal que corresponda según su naturaleza, características y normativa aplicable.",
        },
        {
          tipo: "parrafo",
          texto: "Si un producto presenta defectos de calidad, idoneidad o funcionamiento cubiertos por la garantía, el cliente podrá presentar una reclamación para su evaluación.",
        },
        {
          tipo: "parrafo",
          texto: "De acuerdo con las circunstancias y la legislación aplicable, podrá proceder la reparación, el cambio del producto o la devolución del dinero.",
        },
        {
          tipo: "parrafo",
          texto: "La garantía no cubrirá daños atribuibles a manipulación inadecuada, uso contrario a las instrucciones, almacenamiento incorrecto, modificaciones no autorizadas o causas externas imputables al cliente, cuando estas circunstancias estén debidamente acreditadas y legalmente permitan excluir la responsabilidad del proveedor.",
        },
        {
          tipo: "parrafo",
          texto: "Los productos eléctricos o electrónicos se entregan probados. Se recomienda verificar su funcionamiento al momento de la entrega o instalación. No se responde por sobrecargas o descargas de energía.",
        },
      ],
    },
    {
      id: "productos-quimicos-y-de-aseo",
      nivel: 2,
      titulo: "8. Productos químicos y de aseo",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Por tratarse de productos que pueden requerir condiciones especiales de conservación, seguridad y manipulación, el cliente deberá seguir las instrucciones de uso, almacenamiento, dosificación y precauciones indicadas en la etiqueta o ficha correspondiente.",
        },
        {
          tipo: "parrafo",
          texto: "Los productos químicos deberán mantenerse en sus envases originales, correctamente identificados y fuera del alcance de los niños, conforme a las advertencias de seguridad aplicables.",
        },
        {
          tipo: "parrafo",
          texto: "Por razones de seguridad, los productos abiertos, usados, mezclados, contaminados o manipulados no se recibirán para cambios voluntarios cuando no sea posible garantizar su integridad y comercialización segura.",
        },
        {
          tipo: "parrafo",
          texto: "Esta condición no impide presentar reclamaciones por defectos de calidad, productos entregados incorrectamente o ejercer los derechos legales que correspondan.",
        },
      ],
    },
    {
      id: "pedidos-incorrectos-incompletos-o-con-danos",
      nivel: 2,
      titulo: "9. Pedidos incorrectos, incompletos o con daños",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Si el cliente recibe una referencia diferente a la solicitada, un pedido incompleto o un producto con daños, deberá comunicarse con nosotros a través de los canales oficiales e informar el número de pedido o factura y describir la novedad.",
        },
        {
          tipo: "parrafo",
          texto: "Podrá aportar fotografías u otros soportes que faciliten la revisión del caso.",
        },
        {
          tipo: "parrafo",
          texto: "Industrias Aqua evaluará la solicitud y gestionará la solución que corresponda de acuerdo con la compra y la legislación aplicable.",
        },
      ],
    },
    {
      id: "reversion-del-pago",
      nivel: 2,
      titulo: "10. Reversión del pago",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Cuando la compra se haya realizado mediante instrumentos de pago electrónico, el cliente podrá solicitar la reversión del pago en los casos establecidos por la ley, como fraude, operación no solicitada, producto no recibido, producto que no corresponda a lo adquirido o producto defectuoso, cumpliendo los requisitos y plazos legales.",
        },
      ],
    },
    {
      id: "atencion-de-peticiones-quejas-y-reclamaciones",
      nivel: 2,
      titulo: "11. Atención de peticiones, quejas y reclamaciones",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Para consultas, solicitudes de cambio, garantías, devoluciones o reclamaciones, el cliente podrá comunicarse a través de los canales de atención publicados en nuestra página web.",
        },
        {
          tipo: "parrafo",
          texto: "Las solicitudes serán registradas y atendidas para facilitar su seguimiento. Recomendamos conservar el número de pedido, factura y soportes relacionados con la compra.",
        },
        {
          tipo: "lista",
          elementos: [
            "Atención al cliente: web@aquasuministros.com",
            "WhatsApp para ventas al por mayor: 310 800 1268",
            "Dirección comercial: Calle 37C # 24-12, Villavicencio, Meta",
          ],
        },
      ],
    },
    {
      id: "proteccion-de-datos-personales",
      nivel: 2,
      titulo: "12. Protección de datos personales",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Los datos personales suministrados por los clientes serán tratados conforme a la política de tratamiento de datos personales de Industrias Aqua y a la legislación colombiana aplicable.",
        },
        {
          tipo: "parrafo",
          texto: "La información se utilizará para gestionar pedidos, pagos, entregas, solicitudes de servicio al cliente y demás finalidades informadas al titular, con las autorizaciones que legalmente correspondan.",
        },
      ],
    },
    {
      id: "legislacion-aplicable",
      nivel: 2,
      titulo: "13. Legislación aplicable",
      bloques: [
        {
          tipo: "parrafo",
          texto: "Estas políticas se interpretarán y aplicarán conforme a la legislación colombiana vigente, en especial la Ley 1480 de 2011 —Estatuto del Consumidor—, la Ley 2439 de 2024 y las demás disposiciones aplicables.",
        },
        {
          tipo: "parrafo",
          texto: "La presente política no constituye una renuncia a los derechos irrenunciables de los consumidores.",
        },
      ],
    },
  ],
};
