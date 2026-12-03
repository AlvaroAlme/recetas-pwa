/**
 * @file La landing (P-36, D-71): qué es Stockpot y cómo se usa, para quien
 * llega sin cuenta. Sale en "/" cuando no hay sesión y la app no está
 * instalada (lo decide pantallaPortada() en app.js).
 *
 * Cómo se mueve (D-71, excepción a D-56 solo aquí):
 * - Cada dibujo se traza solo la primera vez que entra en pantalla:
 *   marcarVisto() mide sus líneas, le pone la clase "visto" y el CSS anima
 *   stroke-dashoffset hasta 0.
 * - En el ordenador (desde 48em), un iPhone fijo en el centro (sticky) va
 *   cambiando de captura según el paso que pasa por el medio de la pantalla,
 *   con su dibujo al otro lado.
 * - En el móvil, cada paso lleva su iPhone, que aparece al llegar; el del
 *   paso 2 hace zoom a la parte de arriba y cae la notificación.
 * Todo con clases: el movimiento está en landing.css y "Reducir movimiento"
 * lo deja quieto allí.
 */
import { crearIlustracion, marcarVisto } from '../componentes/ilustraciones.js';
import { el } from '../dom.js';

const CAPTURAS = '/img/landing/';

/** Lo ancho que se ve una captura dentro de su iPhone, para que el navegador elija 375 o 750. */
const ANCHO_CAPTURA = '(min-width: 48em) 250px, 220px';

/**
 * Los cuatro pasos de "Cómo funciona". "aviso": el iPhone de ese paso
 * enseña la notificación de que algo caduca (paso 2).
 */
const PASOS = [
  {
    titulo: 'Apunta lo que compras',
    texto: 'Vuelves del súper, le haces una foto al ticket y cada cosa va a su sitio: nevera, despensa o congelador.',
    dibujo: 'paso-compra',
    captura: 'producto',
    alt: 'Nuevo producto en Stockpot: la leche y el arroz ya apuntados y el yogur a medias, para añadir los tres de una vez.',
  },
  {
    titulo: 'Te avisa de lo que caduca',
    texto: '¿Esas espinacas del fondo? Te avisa a tiempo, para que acaben en el plato y no en la basura.',
    dibujo: 'paso-caduca',
    captura: 'pronto',
    alt: 'Usar pronto: la pechuga de pollo ya caducada, las espinacas que caducan hoy y el yogur, que caduca mañana.',
    aviso: true,
  },
  {
    titulo: 'Cocina con lo que tienes',
    texto: 'Abres la nevera y no se te ocurre nada: el Ayudante mira lo que hay y te propone un plato.',
    dibujo: 'paso-ayudante',
    captura: 'ayudante',
    alt: 'El Ayudante contesta qué hacer para cenar: una crema de calabaza y espinacas con lo que hay en casa.',
  },
  {
    titulo: 'Planifica la semana',
    texto: 'Decide qué coméis cada día y Stockpot apunta en la lista lo que falta.',
    dibujo: 'paso-semana',
    captura: 'semana',
    alt: 'Semana: la comida y la cena de cada día, empezando por el lunes.',
  },
];

/** "Instálala en tu smartphone": los tres pasos de cada sistema, con su dibujo. */
const SISTEMAS = {
  ios: {
    nombre: 'iPhone (iOS)',
    pasos: [
      ['instalar-compartir', 'En Safari, toca Compartir.'],
      ['instalar-anadir', 'Elige «Añadir a pantalla de inicio».'],
      ['instalar-abrir', 'Ábrela desde su icono, como cualquier app.'],
    ],
  },
  android: {
    nombre: 'Android',
    pasos: [
      ['instalar-menu', 'En Chrome, toca el menú ⋮.'],
      ['instalar-descargar', 'Elige «Instalar aplicación».'],
      ['instalar-abrir', 'Ábrela desde su icono, como cualquier app.'],
    ],
  },
};

/**
 * Una captura de la app, en claro o en oscuro según el sistema (<picture>),
 * y de 375 o 750 px según la pantalla (srcset): el navegador baja solo una.
 * @param {string} nombre 'inicio', 'producto'…
 * @param {string} alt Qué enseña.
 * @param {boolean} [primera] La de arriba se pide enseguida; las demás, al acercarse (lazy).
 * @returns {HTMLPictureElement}
 */
function crearCaptura(nombre, alt, primera = false) {
  const fuentes = (modo) =>
    `${CAPTURAS}captura-${nombre}-${modo}-375.webp 375w, ${CAPTURAS}captura-${nombre}-${modo}-750.webp 750w`;
  return el(
    'picture',
    { class: 'landing__captura' },
    el('source', { media: '(prefers-color-scheme: dark)', srcset: fuentes('oscuro'), sizes: ANCHO_CAPTURA }),
    el('img', {
      src: `${CAPTURAS}captura-${nombre}-claro-375.webp`,
      srcset: fuentes('claro'),
      sizes: ANCHO_CAPTURA,
      width: 375,
      height: 812,
      alt,
      loading: primera ? 'eager' : 'lazy',
      decoding: 'async',
    })
  );
}

/**
 * Un iPhone dibujado con CSS (el marco y la isla) con algo dentro.
 * @param {Node[]} contenido
 * @param {string} [clase]
 * @returns {HTMLDivElement}
 */
function crearTelefono(contenido, clase) {
  return el('div', { class: ['telefono', clase].filter(Boolean).join(' ') }, el('div', { class: 'telefono__pantalla' }, contenido));
}

/**
 * La notificación del paso 2, como las de iOS. Decorativa: lo que dice ya
 * lo cuentan el texto del paso y el alt de la captura.
 * @returns {HTMLDivElement}
 */
function crearNotificacion() {
  return el(
    'div',
    { class: 'notificacion', 'aria-hidden': 'true' },
    el('img', { class: 'notificacion__icono', src: '/iconos/icono.svg', alt: '', width: 24, height: 24 }),
    el(
      'p',
      { class: 'notificacion__texto' },
      el('span', { class: 'notificacion__app' }, 'Stockpot · ahora'),
      el('strong', {}, 'Las espinacas caducan hoy'),
      el('span', {}, '¿Una crema para cenar?')
    )
  );
}

/** "Crear cuenta" y "Entrar", los dos caminos de la landing. */
function crearBotones() {
  return el(
    'div',
    { class: 'landing__botones' },
    el('a', { class: 'boton boton--primario', href: '/registro' }, 'Crear cuenta'),
    el('a', { class: 'boton boton--secundario', href: '/entrar' }, 'Entrar')
  );
}

/**
 * "Instálala en tu smartphone": dos botones (iPhone o Android) que enseñan
 * los pasos de cada uno. Sale marcado el sistema del móvil con el que
 * entras; en el ordenador, iPhone.
 * @returns {HTMLElement}
 */
function crearInstalar() {
  const inicial = /android/i.test(navigator.userAgent) ? 'android' : 'ios';
  /** @type {Record<string, HTMLButtonElement>} */
  const botones = {};
  /** @type {Record<string, HTMLOListElement>} */
  const paneles = {};

  /** @param {string} elegido */
  function elegir(elegido) {
    for (const clave of Object.keys(SISTEMAS)) {
      botones[clave].setAttribute('aria-pressed', String(clave === elegido));
      paneles[clave].hidden = clave !== elegido;
    }
  }

  for (const [clave, sistema] of Object.entries(SISTEMAS)) {
    paneles[clave] = el(
      'ol',
      { class: 'landing__instalar-pasos', id: `instalar-${clave}`, hidden: clave !== inicial },
      sistema.pasos.map(([dibujo, texto]) => el('li', {}, crearIlustracion(dibujo, 'landing__icono-instalar'), el('p', {}, texto)))
    );
    botones[clave] = el(
      'button',
      {
        type: 'button',
        class: 'landing__sistema',
        'aria-pressed': String(clave === inicial),
        'aria-controls': `instalar-${clave}`,
        onclick: () => elegir(clave),
      },
      sistema.nombre
    );
  }

  return el(
    'section',
    { class: 'landing__seccion landing__instalar', 'aria-labelledby': 'landing-instalar' },
    el('h2', { id: 'landing-instalar', class: 'landing__subtitulo' }, 'Instálala en tu smartphone'),
    el('p', { class: 'landing__entradilla' }, 'Funciona desde el navegador, sin pasar por ninguna tienda de apps.'),
    el('div', { class: 'landing__sistemas', role: 'group', 'aria-label': 'Tu móvil' }, botones.ios, botones.android),
    paneles.ios,
    paneles.android
  );
}

/**
 * @returns {import('../router.js').Vista}
 */
export function pantallaLanding() {
  const portada = el(
    'section',
    { class: 'landing__portada', 'aria-labelledby': 'landing-titulo' },
    el(
      'div',
      { class: 'landing__presentacion' },
      el('p', { class: 'landing__marca' }, el('img', { src: '/iconos/icono.svg', alt: '', width: 36, height: 36 }), 'Stockpot'),
      el('h1', { id: 'landing-titulo', class: 'landing__titulo' }, 'Tu cocina, bajo control'),
      el(
        'p',
        { class: 'landing__lema' },
        '¿Quedan huevos? ¿Caduca el yogur? Stockpot lo sabe antes que tú, y te dice qué cocinar con lo que hay en casa.'
      ),
      crearBotones()
    ),
    el(
      'div',
      { class: 'landing__escaparate' },
      crearIlustracion('olla', 'landing__olla'),
      crearTelefono([crearCaptura('inicio', 'Inicio de Stockpot: lo que comes hoy y lo que caduca pronto.', true)])
    )
  );

  // El escenario del ordenador: el iPhone fijo con las cuatro capturas una
  // encima de otra (se ve la del paso activo) y los dibujos a los lados.
  const capturasFijas = PASOS.map((paso, i) =>
    el('div', { class: `landing__capa${i === 0 ? ' activa' : ''}` }, crearCaptura(paso.captura, paso.alt))
  );
  const telefonoFijo = crearTelefono([...capturasFijas, crearNotificacion()], 'landing__telefono-fijo');
  // El dibujo va al lado contrario del texto: los pasos impares (1, 3) tienen
  // el texto a la izquierda, así que su dibujo va a la derecha.
  const dibujosFijos = PASOS.map((paso, i) =>
    crearIlustracion(paso.dibujo, `landing__dibujo-fijo landing__dibujo-fijo--${i % 2 === 0 ? 'derecha' : 'izquierda'}`)
  );
  const escena = el('div', { class: 'landing__escena' }, dibujosFijos, telefonoFijo);

  const pasos = PASOS.map((paso, i) =>
    el(
      'li',
      { class: `landing__paso${i % 2 === 1 ? ' landing__paso--derecha' : ''}` },
      el('span', { class: 'landing__numero', 'aria-hidden': 'true' }, String(i + 1)),
      el('h3', { class: 'landing__paso-titulo' }, paso.titulo),
      el('p', { class: 'landing__paso-texto' }, paso.texto),
      crearIlustracion(paso.dibujo, 'landing__dibujo'),
      el(
        'div',
        { class: 'landing__ventana' },
        el(
          'div',
          { class: `landing__zoom${paso.aviso ? ' landing__zoom--aviso' : ''}` },
          crearTelefono([crearCaptura(paso.captura, paso.alt), paso.aviso && crearNotificacion()])
        )
      )
    )
  );

  const comoFunciona = el(
    'section',
    { class: 'landing__seccion landing__como', 'aria-labelledby': 'landing-como' },
    el('h2', { id: 'landing-como', class: 'landing__subtitulo' }, 'Cómo funciona'),
    el('div', { class: 'landing__narrativa' }, escena, el('ol', { class: 'landing__pasos' }, pasos))
  );

  const final = el(
    'section',
    { class: 'landing__seccion landing__final', 'aria-labelledby': 'landing-final' },
    el('h2', { id: 'landing-final', class: 'landing__subtitulo' }, '¿Empezamos?'),
    el('a', { class: 'boton boton--primario', href: '/registro' }, 'Crear cuenta'),
    el('p', {}, '¿Ya tienes cuenta? ', el('a', { href: '/entrar' }, 'Entra')),
    el('p', {}, el('a', { href: '/privacidad' }, 'Privacidad'))
  );

  const contenido = el('div', { class: 'landing' }, portada, comoFunciona, crearInstalar(), final);

  /** @type {IntersectionObserver[]} */
  let observadores = [];

  /**
   * El paso que pasa por el medio de la pantalla: su captura en el iPhone
   * fijo, su dibujo al lado (que se traza la primera vez) y, en el paso 2,
   * la notificación.
   * @param {number} indice
   */
  function activar(indice) {
    capturasFijas.forEach((capa, i) => capa.classList.toggle('activa', i === indice));
    dibujosFijos.forEach((dibujo, i) => {
      dibujo.classList.toggle('activa', i === indice);
      if (i === indice) marcarVisto(dibujo);
    });
    telefonoFijo.classList.toggle('avisando', PASOS[indice].aviso === true);
  }

  return {
    titulo: 'Tu cocina, bajo control',
    portada: true,
    contenido,
    // Empiezo a mirar el scroll cuando la pantalla ya está puesta.
    alMostrar() {
      // 1) Lo que entra en pantalla, una sola vez: los dibujos se trazan y
      //    los iPhone del móvil aparecen. Cuando ya está visto, dejo de mirarlo.
      const entradas = new IntersectionObserver(
        (cambios) => {
          for (const cambio of cambios) {
            if (!cambio.isIntersecting) continue;
            marcarVisto(cambio.target);
            entradas.unobserve(cambio.target);
          }
        },
        { threshold: 0.3 }
      );
      for (const nodo of contenido.querySelectorAll('.ilustracion-hueco:not(.landing__dibujo-fijo), .landing__ventana')) {
        entradas.observe(nodo);
      }

      // 2) Qué paso está en el medio: con rootMargin recorto la zona que miro
      //    a una franja del 10 % en el centro; el paso que la cruza es el activo.
      const centro = new IntersectionObserver(
        (cambios) => {
          for (const cambio of cambios) {
            if (cambio.isIntersecting) activar(pasos.indexOf(cambio.target));
          }
        },
        { rootMargin: '-45% 0px -45% 0px' }
      );
      for (const paso of pasos) centro.observe(paso);

      observadores = [entradas, centro];
    },
    alSalir() {
      for (const observador of observadores) observador.disconnect();
    },
  };
}
