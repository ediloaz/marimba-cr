import type { Faq } from "@/seo/structured-data";

export const MARIMBA_PAGE = {
  name: "Marimba virtual",
  description:
    "Marimba virtual gratis para tocar con los dedos, el mouse o el teclado, guardar los últimos 16 golpes y compartir el ritmo por WhatsApp.",
} as const;

export const MARIMBA_FAQS: readonly Faq[] = [
  {
    question: "¿Puedo tocar la marimba virtual gratis desde el celular?",
    answer:
      "Sí. Funciona en el navegador del celular, la tablet o la compu, sin descargar nada, sin registro y sin anuncios. Tocá una lámina y suena al instante.",
  },
  {
    question: "¿Cómo se toca la marimba virtual con el teclado?",
    answer:
      "Las teclas A, S, D, F, G, H, J y K tocan Do, Re, Mi, Fa, Sol, La, Si y el Do agudo. Si mantenés una tecla apretada suena una sola vez, como una lámina de verdad.",
  },
  {
    question: "¿Se pueden tocar varias notas al mismo tiempo?",
    answer:
      "Sí. Con dos o más dedos, o con varias teclas a la vez, suenan todas juntas. También podés deslizar el dedo o el mouse apretado sobre las láminas para hacer un glissando.",
  },
  {
    question: "¿Cómo comparto mi ritmo por WhatsApp?",
    answer:
      "La marimba recuerda tus últimos 16 golpes con su ritmo. Tocá «Mandar por WhatsApp» o «Copiar enlace»: las notas viajan dentro del mismo enlace, sin subir nada a ningún servidor, y quien lo abra lo escucha y puede responder con el suyo.",
  },
  {
    question: "¿Sirve como marimba para niños?",
    answer:
      "Sí. No pide datos, no usa el micrófono ni graba audio, y no hay nada que configurar: es tocar y escuchar. El volumen se ajusta o se silencia con un toque.",
  },
  {
    question: "¿Qué notas tiene y cómo está afinada?",
    answer:
      "Tiene una octava diatónica completa, de Do4 a Do5, afinada con la referencia La = 440 Hz. El sonido se genera en el navegador, sin grabaciones, imitando los armónicos de una lámina de madera.",
  },
  {
    question: "No escucho nada, ¿qué hago?",
    answer:
      "Revisá el volumen del dispositivo y que la marimba no esté silenciada. En algunos celulares el primer sonido arranca cuando levantás el dedo de la primera lámina; de ahí en adelante responde al instante.",
  },
];

const SOURCES = [
  {
    label:
      "Teletica: estudiantes celebran el Día Nacional de la Marimba en Nicoya",
    href: "https://www.teletica.com/nacional/nicoya-se-llena-de-musica-estudiantes-celebraran-el-dia-nacional-de-la-marimba_422041",
  },
  {
    label:
      "El Mundo CR: se declara el 30 de noviembre Día Nacional de la Marimba Costarricense",
    href: "https://elmundo.cr/costa-rica/presidente-declara-dia-nacional-de-la-marimba-costarricense-el-30-de-noviembre/",
  },
  {
    label: "Revista InterSedes (UCR): la marimba en Guanacaste",
    href: "https://revistas.ucr.ac.cr/index.php/intersedes/article/download/917/978/1326",
  },
] as const;

/** Short reading under the instrument: how to play, the marimba in Costa Rica and why this one sounds like wood. */
export function MarimbaInfo() {
  return (
    <div className="prose-content">
      <h2>Cómo tocar esta marimba virtual</h2>
      <p>
        Tocá las láminas con el dedo o con el mouse, o usá el teclado: de la{" "}
        <kbd>A</kbd> a la <kbd>K</kbd> suena la escala de Do. Podés tocar varias
        notas a la vez y deslizar el dedo para pasar por todas las láminas. Es
        un simulador de marimba pensado para tocar gratis desde el celular, sin
        instalar nada.
      </p>
      <p>
        Mientras tocás, la marimba guarda tus últimos 16 golpes con el tiempo
        entre cada uno. Con <strong>Repetir</strong> los escuchás tal como los
        tocaste y con <strong>Mandar por WhatsApp</strong> se los mandás a quien
        querás, que los oye en su propio teléfono y puede contestarte con otro
        ritmo.
      </p>

      <h2>La marimba en Costa Rica</h2>
      <p>
        La marimba es el instrumento musical nacional de Costa Rica desde 1996,
        por el Decreto Ejecutivo N.º 25114-C. En 2017, la Ley N.º 9419 la
        reconoció además como símbolo de la cultura y el folclore costarricense,
        y estableció el 30 de noviembre como el Día Nacional de la Marimba
        Costarricense.
      </p>
      <p>
        Su tradición es especialmente fuerte en Guanacaste, en cantones como
        Santa Cruz, Nicoya, Liberia y Cañas, y también tuvo grupos de
        marimbistas en el Valle Central, como en Escazú y Santa Ana. Las
        marimbas tradicionales usaban resonadores de calabaza o de bejuco; hoy
        es común verlas con tubos.
      </p>

      <h2>Por qué suena a madera</h2>
      <p>
        Cada lámina de una marimba se talla para que, además de su nota, vibre
        con un armónico dos octavas más arriba y otro todavía más agudo, que se
        apagan mucho antes que la nota principal. Debajo, el resonador refuerza
        esa nota y le da cuerpo. Esta marimba online reproduce ese
        comportamiento en el navegador: varios armónicos afinados, un golpe de
        baqueta breve y una caída natural, sin descargar grabaciones.
      </p>

      <h3>Fuentes</h3>
      <ul>
        {SOURCES.map((source) => (
          <li key={source.href}>
            <a href={source.href} rel="noopener noreferrer">
              {source.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
