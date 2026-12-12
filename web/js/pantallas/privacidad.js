/**
 * @file Pantalla Privacidad (P-18, SEC-04): qué datos guardo, dónde y para
 * qué, que las fotos de los tickets y los mensajes del Ayudante van a
 * Anthropic, la cuota de IA y cómo borrarlo todo. Es pública (se abre sin
 * sesión) y no llama a la API.
 *
 * Arriba del todo, el interruptor de las estadísticas (D-82): es lo único
 * que se cambia aquí, y se guarda en el dispositivo al tocarlo.
 */
import { CUOTA_CHAT_DIARIA, CUOTA_IA_DIARIA, DIAS_CONVERSACION, MINUTOS_ENTRE_SINCRONIZACIONES } from '/compartido/constantes.js';
import { decisionAnalitica, guardarDecisionAnalitica } from '../analitica.js';
import { el } from '../dom.js';

// Donde me pueden escribir (P-18).
const CONTACTO = 'https://github.com/AlvaroAlme';

/**
 * Un apartado: su título y sus párrafos o listas.
 * @param {string} titulo
 * @param {...Node} contenido
 * @returns {HTMLElement}
 */
function apartado(titulo, ...contenido) {
  return el('section', { class: 'privacidad__apartado' }, el('h2', {}, titulo), ...contenido);
}

/** Lo que pone debajo del interruptor, según lo que haya contestado. */
const TEXTO_DECISION = { aceptada: 'Ahora: sí', rechazada: 'Ahora: no' };

/**
 * La tarjeta con el interruptor "Contar mis visitas" (D-82). Es una casilla
 * con role="switch" (el lector dice "interruptor, activado") y el atributo
 * switch, que en Safari 17.4 o más la pinta como los interruptores de iOS;
 * los demás navegadores enseñan una casilla normal.
 * @returns {HTMLElement}
 */
function crearInterruptorEstadisticas() {
  const decision = decisionAnalitica();
  const estado = el('span', { class: 'casilla__ayuda tono--tenue', 'aria-live': 'polite' }, TEXTO_DECISION[decision] ?? 'Aún no has contestado');
  const entrada = el('input', {
    class: 'casilla__entrada',
    type: 'checkbox',
    role: 'switch',
    switch: true,
    checked: decision === 'aceptada',
    onchange: () => {
      const nueva = entrada.checked ? 'aceptada' : 'rechazada';
      guardarDecisionAnalitica(nueva);
      estado.textContent = TEXTO_DECISION[nueva];
    },
  });
  return el(
    'section',
    { class: 'tarjeta', 'aria-labelledby': 'estadisticas-titulo' },
    el('h2', { class: 'titulo-seccion', id: 'estadisticas-titulo' }, 'Estadísticas de uso'),
    el(
      'label',
      { class: 'casilla casilla--con-ayuda' },
      entrada,
      el('span', { class: 'casilla__textos' }, el('span', {}, 'Contar mis visitas con Google Analytics'), estado)
    )
  );
}

/** @returns {import('../router.js').Vista} */
export function pantallaPrivacidad() {
  return {
    titulo: 'Privacidad',
    atras: '/',
    contenido: el(
      'article',
      { class: 'privacidad' },
      crearInterruptorEstadisticas(),
      el('p', {}, 'Stockpot es un proyecto personal. Aquí te cuento qué datos guarda, dónde y para qué.'),
      el('p', { class: 'tono--tenue' }, 'Última actualización: 12 de diciembre de 2026.'),

      apartado(
        'Qué datos guardo',
        el(
          'ul',
          {},
          el('li', {}, 'Tu cuenta: tu nombre, tu email y tu contraseña cifrada (nadie puede leerla, tampoco yo).'),
          el('li', {}, 'Tu casa: su nombre, su zona horaria, quién vive en ella y sus productos y tuppers. Lo ve todo el que viva en tu casa.'),
          el('li', {}, 'Si activas los avisos, la dirección que da tu navegador para mandártelos.'),
          el('li', {}, 'Tu conversación con el Ayudante, mientras no la borres (más abajo te cuento cuánto dura).'),
          el('li', {}, 'Cuántas veces usas la IA cada día y cuándo aceptaste cada aviso de privacidad.')
        ),
        el('p', {}, 'Uso una cookie propia, «sesion», para saber que eres tú durante 30 días. No hay cookies de publicidad; las de las estadísticas de uso solo se ponen si las aceptas (más abajo).'),
        el('p', {}, 'Para que la app funcione sin conexión, tu móvil guarda una copia de lo último que has visto. Se borra al cerrar sesión.')
      ),

      apartado(
        'Dónde están',
        el(
          'ul',
          {},
          el('li', {}, 'La base de datos (Neon) y el servidor (Render), en Frankfurt, dentro de la Unión Europea.'),
          el('li', {}, 'Los avisos los entrega el servicio de tu navegador (Apple, Google o Mozilla).'),
          el('li', {}, 'Los correos (para recuperar tu contraseña o cambiar tu email) los envía Resend desde Irlanda. Recibe tu email y el texto del correo; los datos de su cuenta están en Estados Unidos. Solo te escribo cuando tú lo pides, nunca publicidad.')
        )
      ),

      apartado(
        'Las fotos de los tickets',
        el('p', {}, 'Cuando escaneas un ticket, la foto o el PDF se envía a Anthropic (Claude) para leer los productos. Mi servidor no la guarda ni la apunta en ningún registro: solo existe mientras dura la lectura.'),
        el(
          'p',
          {},
          'Anthropic la trata según su ',
          el('a', { href: 'https://www.anthropic.com/legal/privacy', target: '_blank', rel: 'noopener' }, 'política de privacidad'),
          '. Te recomiendo recortar la foto para que solo salga la lista de productos.'
        ),
        el('p', {}, `Cada persona puede escanear ${CUOTA_IA_DIARIA} tickets al día: así controlo lo que cuesta.`)
      ),

      apartado(
        'El Ayudante',
        el('p', {}, 'Cuando le escribes al Ayudante, tu mensaje se envía a Anthropic (Claude) para responderte, junto con lo que el Ayudante necesite leer de tu inventario, tus recetas y tu plan de comidas.'),
        el(
          'p',
          {},
          `La conversación se guarda ${DIAS_CONVERSACION} días desde tu último mensaje y solo la ves tú (no el resto de tu casa). `,
          'Se borra antes si pulsas «Nueva conversación» o si borras tu cuenta, y no te sigue si te cambias de casa.'
        ),
        el('p', {}, 'Las recetas y los platos que te propone no se guardan hasta que tú los confirmas.'),
        el('p', {}, `Cada persona puede enviar ${CUOTA_CHAT_DIARIA} mensajes al día.`)
      ),

      apartado(
        'El calendario',
        el('p', {}, 'Si conectas el calendario de Google de tu casa (Perfil › Hogar), guardo su dirección privada cifrada: nunca te la vuelvo a enseñar, no la apunto en ningún registro y sin la clave del servidor no se puede leer.'),
        el('p', {}, `Mi servidor lee el calendario directamente de Google al abrir la Semana (como mucho cada ${MINUTOS_ENTRE_SINCRONIZACIONES} minutos) y solo guarda el título de las citas que caen a la hora de comer o de cenar, como nota de «Fuera de casa». Lo ve todo el que viva en tu casa.`),
        el('p', {}, '«Quitar el calendario» borra la dirección y esas citas de hoy en adelante. En Google puedes cambiar la dirección secreta cuando quieras: la antigua deja de funcionar.')
      ),

      apartado(
        'Estadísticas de uso',
        el('p', {}, 'Si aceptas, uso Google Analytics para saber cuánta gente usa Stockpot, cuánto tiempo y qué pantallas se abren más. También cuento, sin ningún detalle, cuándo alguien crea su cuenta, escanea un ticket, le escribe al Ayudante o cocina una receta, y si usa la app instalada o en el navegador.'),
        el('p', {}, 'No le llega lo que guardas: ni tus productos, ni tus recetas, ni lo que escribes, ni tu email. De cada pantalla solo va de qué tipo es (por ejemplo, «una receta»), nunca cuál.'),
        el(
          'p',
          {},
          'Google pone dos cookies («_ga» y «_ga_…») para distinguir una visita de otra y guarda los datos 2 meses. Google está en Estados Unidos, dentro del Marco de Privacidad de Datos entre la UE y EE. UU., y los trata según su ',
          el('a', { href: 'https://policies.google.com/privacy', target: '_blank', rel: 'noopener' }, 'política de privacidad'),
          '.'
        ),
        el('p', {}, 'Si no aceptas, no se carga nada de Google. Lo cambias cuando quieras arriba del todo; al quitarlo, borro sus cookies. Lo que contestes se guarda en este dispositivo y te lo vuelvo a preguntar a los 24 meses.')
      ),

      apartado(
        'Borrar tus datos',
        el('p', {}, 'En Perfil › Seguridad › Borrar cuenta se borra al momento tu cuenta, tus sesiones, tus avisos y tu conversación con el Ayudante. Si eras la única persona de tu casa, también la casa con sus productos y tuppers; si no, la casa sigue para los demás.')
      ),

      apartado(
        'Contacto',
        el(
          'p',
          {},
          'Si tienes dudas o quieres pedirme algo sobre tus datos, escríbeme a través de ',
          el('a', { href: CONTACTO, target: '_blank', rel: 'noopener' }, 'mi perfil de GitHub'),
          '.'
        )
      )
    ),
  };
}
