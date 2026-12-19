/**
 * @file Pantalla Privacidad (P-18, SEC-04): qué datos guardo, dónde y para
 * qué, que las fotos de los tickets y los mensajes del Ayudante van a
 * Anthropic, la cuota de IA y cómo borrarlo todo. Desde D-84, todo lo que
 * pide el RGPD: quién es el responsable, por qué puedo tratar cada dato,
 * cuánto lo guardo, quién más lo trata, tus derechos y la edad. Es pública
 * (se abre sin sesión) y no llama a la API.
 *
 * Arriba del todo, el interruptor de las estadísticas (D-82): es lo único
 * que se cambia aquí, y se guarda en el dispositivo al tocarlo.
 */
import { CUOTA_CHAT_DIARIA, CUOTA_IA_DIARIA, DIAS_CONVERSACION, MINUTOS_ENTRE_SINCRONIZACIONES } from '/compartido/constantes.js';
import { decisionAnalitica, guardarDecisionAnalitica } from '../analitica.js';
import { el } from '../dom.js';

// Donde me pueden escribir (P-18 y P-39, D-84).
export const CORREO_CONTACTO = 'hola@stockpot.es';

/** @returns {HTMLAnchorElement} El correo de contacto como enlace. */
export function enlaceCorreo() {
  return el('a', { href: `mailto:${CORREO_CONTACTO}` }, CORREO_CONTACTO);
}

/**
 * Un apartado: su título y sus párrafos o listas. Lo usa también Condiciones.
 * @param {string} titulo
 * @param {...Node} contenido
 * @returns {HTMLElement}
 */
export function apartado(titulo, ...contenido) {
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
      el('p', {}, 'Stockpot es un proyecto personal y gratuito. Aquí te cuento qué datos guarda, para qué, cuánto tiempo y qué puedes hacer con ellos.'),
      el('p', { class: 'tono--tenue' }, 'Última actualización: 18 de diciembre de 2026.'),

      apartado(
        'Quién es el responsable',
        el('p', {}, 'Soy Alvaro Almecija, quien ha hecho Stockpot y quien decide qué se hace con tus datos (lo que la ley llama «responsable del tratamiento»). Puedes escribirme a ', enlaceCorreo(), '.')
      ),

      apartado(
        'Qué datos guardo',
        el(
          'ul',
          {},
          el('li', {}, 'Tu cuenta: tu nombre, tu email, tu contraseña cifrada (nadie puede leerla, tampoco yo) y cuándo aceptaste las condiciones.'),
          el('li', {}, 'Tu casa: su nombre, su zona horaria, quién vive en ella y lo que apuntáis (productos, tuppers, recetas, el plan y la lista). Lo ve todo el que viva en tu casa.'),
          el('li', {}, 'Tu alimentación, si la marcas en el Perfil.'),
          el('li', {}, 'Si activas los avisos, la dirección que da tu navegador para mandártelos.'),
          el('li', {}, 'Tu conversación con el Ayudante, mientras dure (más abajo).'),
          el('li', {}, 'Cuántas veces usas la IA cada día y cuándo aceptaste cada aviso de privacidad.')
        ),
        el('p', {}, 'Uso una cookie propia, «sesion», para saber que eres tú. No hay cookies de publicidad; las de las estadísticas solo se ponen si las aceptas (más abajo).'),
        el('p', {}, 'Para que la app funcione sin conexión, tu móvil guarda una copia de lo último que has visto. Se borra al cerrar sesión.')
      ),

      apartado(
        'Para qué y por qué puedo',
        el(
          'ul',
          {},
          el('li', {}, el('strong', {}, 'Para darte el servicio'), ' que pides al crear la cuenta: guardar lo de tu casa, leer tus tickets, el Ayudante, el calendario y los correos que pides (recuperar la contraseña, cambiar el email). Es necesario para cumplir las condiciones que aceptas (art. 6.1.b del RGPD).'),
          el('li', {}, el('strong', {}, 'Los avisos en el móvil'), ', solo si los activas. Los quitas cuando quieras en Perfil › Avisos (art. 6.1.a, consentimiento).'),
          el('li', {}, el('strong', {}, 'Las estadísticas de Google Analytics'), ', solo si las aceptas. Las quitas arriba del todo (art. 6.1.a, consentimiento).'),
          el('li', {}, el('strong', {}, 'La seguridad'), ': limitar los intentos de entrar, las cuotas de la IA y un registro técnico de las peticiones al servidor, para que nadie abuse de la app ni la tire (art. 6.1.f, interés legítimo).')
        ),
        el('p', {}, 'No uso tus datos para nada más: ni publicidad, ni perfiles, ni se los vendo a nadie.')
      ),

      apartado(
        'Cuánto tiempo los guardo',
        el(
          'ul',
          {},
          el('li', {}, 'Tu cuenta y lo de tu casa: hasta que borres tu cuenta (o, en una casa compartida, hasta que la borre la última persona).'),
          el('li', {}, 'La sesión: 30 días, o hasta que la cierres.'),
          el('li', {}, `La conversación con el Ayudante: ${DIAS_CONVERSACION} días desde tu último mensaje.`),
          el('li', {}, 'Cuántas veces usas la IA: 30 días.'),
          el('li', {}, 'Los enlaces de los correos: caducan (30 minutos el de la contraseña y 24 horas el del email) y se borran una semana después.'),
          el('li', {}, 'Las fotos y los PDF de los tickets: no se guardan.'),
          el('li', {}, 'El registro técnico del servidor (dirección IP, hora y página pedida): se va borrando solo, lo más antiguo primero.'),
          el('li', {}, 'Las estadísticas de Google: 2 meses.'),
          el('li', {}, 'Al borrar tu cuenta, puede quedar hasta 6 horas en las copias de seguridad de la base de datos; después desaparece del todo.')
        )
      ),

      apartado(
        'Dónde están y quién más los trata',
        el(
          'ul',
          {},
          el('li', {}, 'El servidor, en clouding.io, en España.'),
          el('li', {}, 'La base de datos, en Neon, en Frankfurt (Alemania).'),
          el('li', {}, 'Los correos los envía Resend desde Irlanda: recibe tu email y el texto del correo. Solo te escribo cuando tú lo pides, nunca publicidad.'),
          el('li', {}, 'Los tickets y los mensajes del Ayudante, Anthropic (Claude), en Estados Unidos.'),
          el('li', {}, 'Las estadísticas, Google, en Estados Unidos, solo si las aceptas.'),
          el('li', {}, 'Los avisos los entrega el servicio de tu navegador (Apple, Google o Mozilla).'),
          el('li', {}, `Si me escribes a ${CORREO_CONTACTO}, el correo pasa por DonDominio (España) hasta mi buzón.`)
        ),
        el('p', {}, 'Todos tratan tus datos solo para darme su servicio. Cuando salen de la Unión Europea (Anthropic, Resend y Google), es con las garantías que pide el RGPD: el Marco de Privacidad de Datos UE-EE. UU. o las cláusulas contractuales tipo de la Comisión Europea.')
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
        'Tus derechos',
        el('p', {}, 'Puedes pedirme ver tus datos, corregirlos, borrarlos, llevártelos en un archivo, oponerte a que los use o que deje de usarlos un tiempo. Y retirar cuando quieras lo que hayas aceptado (los avisos y las estadísticas), sin que cambie lo de antes.'),
        el('p', {}, 'Muchas cosas las tienes en la app: tu nombre y tu email en Perfil › Datos personales, y borrar tu cuenta en Perfil › Seguridad. Para lo demás, escríbeme a ', enlaceCorreo(), ' desde el email de tu cuenta y te contesto en un mes como mucho.'),
        el(
          'p',
          {},
          'Si no te convence mi respuesta, puedes reclamar ante la ',
          el('a', { href: 'https://www.aepd.es', target: '_blank', rel: 'noopener' }, 'Agencia Española de Protección de Datos'),
          '.'
        )
      ),

      apartado('Edad', el('p', {}, 'Para crear una cuenta tienes que tener 14 años o más.')),

      apartado(
        'Borrar tus datos',
        el('p', {}, 'En Perfil › Seguridad › Borrar cuenta se borra al momento tu cuenta, tus sesiones, tus avisos y tu conversación con el Ayudante. Si eras la única persona de tu casa, también la casa con sus productos y tuppers; si no, la casa sigue para los demás.')
      ),

      apartado('Si cambia esta página', el('p', {}, 'Si cambio algo importante, te lo diré en la app.')),

      el('p', {}, 'Mira también las ', el('a', { href: '/condiciones' }, 'condiciones de uso'), '.')
    ),
  };
}
