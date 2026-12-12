/**
 * @file La landing (P-36, D-71, D-73 y D-74): qué es Stockpot y cómo se usa,
 * para quien llega sin cuenta. Sale en "/" cuando no hay sesión y la app no
 * está instalada (lo decide pantallaPortada() en app.js).
 *
 * La portada es una cocina ilustrada (D-74) que se queda fija a pantalla
 * completa mientras pasan por encima las "paradas": la portada, los cinco
 * pasos y el final, cada una del alto de la pantalla, con su tarjeta (abajo
 * en el móvil, a la derecha en el ordenador; el final no lleva). Después
 * vienen "Instálala", "¿Empezamos?" y el pie. La página se clava en cada
 * parada (scroll-snap, "Encaja") y entonces:
 * - la cámara (un div con todas las capas dentro, al que cambio translate y
 *   scale) va sola hasta lo que hay que ver de esa parada;
 * - el gorro de cocinero (el Ayudante) anda hasta allí, con dos posturas que
 *   se alternan, y dice algo en un bocadillo;
 * - en los fogones sale la olla de un salto y, al final, un círculo de las
 *   películas antiguas se cierra sobre ella.
 * Todo eso lo muevo yo con requestAnimationFrame: el gorro va por un camino
 * con rodeos y cambia de postura, y eso no lo sabe hacer una transición de
 * CSS. Con "Reducir movimiento", la cámara salta a cada parada y nada anda.
 */
import { crearIcono } from '../componentes/iconos.js';
import { crearIlustracion, marcarVisto } from '../componentes/ilustraciones.js';
import { el } from '../dom.js';

const IMAGENES = '/img/landing/';

/** Lo ancho que se ve una captura dentro de su iPhone pequeño, para que el navegador elija 375 o 750. */
const ANCHO_CAPTURA = '(min-width: 48em) 140px, 112px';

/** El ancho a partir del cual la tarjeta va a la derecha (el mismo que en landing.css). */
const ANCHA = '(min-width: 48em)';

/** La cocina mide 1024 × 1024 px: todas las medidas de aquí van en píxeles de esa imagen. */
const LADO = 1024;

/** Lo alto que es el gorro de pie, y cuánto más grande sale al principio (230 px, como el sentado de la portada). */
const ALTO_GORRO = 175;
const TAMANO_PORTADA = 1.31;

/** La parte del primer tramo que dura el salto de la mesa al suelo. */
const SALTO = 0.2;

/** La olla, en el fuego de delante: dónde apoya y lo alta que es. */
const OLLA = { pie: [406, 388], alto: 112 };

/** La mesa: si el gorro pisa por detrás de sus patas (y < fondo), entre x0 y x1, la mesa lo tapa. */
const MESA = { x0: 370, x1: 660, fondo: 760 };

/** El zoom máximo: las imágenes son de 1024 px y, más cerca, se verían borrosas. */
const ZOOM_MAXIMO = 2.6;

/** El radio del círculo del final, en partes del lado más corto de la pantalla. */
const RADIO_FINAL = 0.3;

/** Lo que tarda la cámara de una parada a la siguiente (si salta varias, algo más). */
const DURACION = 1100;

/** Cada cuánto cambia el gorro de pie al andar. */
const PASO_MS = 150;

/**
 * Las paradas, en el orden del scroll: la portada, los cinco pasos y el final.
 * - caja: lo que tiene que verse [x0, y0, x1, y1];
 * - gorro: dónde pisa el gorro (en la portada, donde está sentado);
 * - via: puntos por los que pasa al venir aquí (para rodear la mesa);
 * - baja: en la portada, dónde cae al saltar de la mesa;
 * - postura y dice: cómo se queda y lo que dice en el bocadillo.
 */
const PARADAS = [
  { caja: [40, 225, 990, 925], gorro: [445, 730], baja: [430, 822], postura: 'saluda', dice: '¡Hola!' },
  { caja: [500, 240, 800, 640], gorro: [660, 610], via: [[330, 715]], postura: 'saluda', dice: '¡Apuntado!' },
  { caja: [60, 230, 400, 720], gorro: [262, 690], via: [[400, 585]], postura: 'espinacas', dice: '¡Caducan hoy!' },
  { caja: [300, 270, 530, 580], gorro: [470, 566], via: [[340, 610]], postura: 'saluda', dice: '¡Sale una crema!' },
  { caja: [330, 520, 700, 860], gorro: [590, 822], via: [[690, 700]], postura: 'saluda', dice: 'Lunes: lentejas' },
  { caja: [740, 240, 980, 700], gorro: [800, 675], postura: 'saluda', dice: 'Falta café' },
  // En el final, sin bocadillo: solo la olla en el círculo y el botón de "Instálala".
  { caja: [345, 262, 470, 400], gorro: [470, 566], postura: 'saluda', dice: '' },
];

/** Las cuatro posturas del gorro, con el ancho de su imagen (todas miden 563 de alto, así no saltan al cambiar). */
const POSTURAS = { saluda: 345, anda1: 335, anda2: 301, espinacas: 328 };

/** Los cinco pasos, con su texto y su captura (con el alt de lo que enseña). "aviso": su iPhone enseña la notificación. */
const PASOS = [
  {
    titulo: 'Apunta lo que compras',
    texto: 'Vuelves del súper, le haces una foto al ticket y cada cosa va a su sitio: nevera, despensa o congelador.',
    captura: 'producto',
    alt: 'Nuevo producto en Stockpot: la leche y el arroz ya apuntados y el yogur a medias, para añadir los tres de una vez.',
  },
  {
    titulo: 'Te avisa de lo que caduca',
    texto: '¿Esas espinacas del fondo? Te avisa a tiempo, para que acaben en el plato y no en la basura.',
    captura: 'pronto',
    alt: 'Usar pronto: la pechuga de pollo ya caducada, las espinacas que caducan hoy y el yogur, que caduca mañana.',
    aviso: true,
  },
  {
    titulo: 'Cocina con lo que tienes',
    texto: 'Abres la nevera y no se te ocurre nada: el Ayudante (sí, el que te acompaña) mira lo que hay y te propone un plato.',
    captura: 'ayudante',
    alt: 'El Ayudante contesta qué hacer para cenar: una crema de calabaza y espinacas con lo que hay en casa.',
  },
  {
    titulo: 'Planifica la semana',
    texto: 'Decide qué coméis cada día con las recetas que ya tienes.',
    captura: 'semana',
    alt: 'Semana: la comida y la cena de cada día, empezando por el lunes.',
  },
  {
    titulo: 'Lo que falta, a la lista',
    texto: 'Lo que se acaba y lo que piden las recetas de la semana va solo a la lista, compartida con tu casa.',
    captura: 'lista',
    alt: 'Lista de la compra: patatas, plátanos, café y pan, para todos los de casa.',
  },
];

/** "Instálala en tu smartphone": los tres pasos de cada sistema, con su dibujo. */
const SISTEMAS = {
  ios: {
    nombre: 'iPhone (iOS)',
    pasos: [
      ['instalar-compartir', 'En Safari, toca Compartir.'],
      ['instalar-anadir', 'Elige «Añadir a pantalla de inicio».'],
      ['instalar-abrir', 'Ábrela desde su icono y, en «¿No tienes cuenta?», toca «Créala».'],
    ],
  },
  android: {
    nombre: 'Android',
    pasos: [
      ['instalar-menu', 'En Chrome, toca el menú ⋮.'],
      ['instalar-descargar', 'Elige «Instalar aplicación».'],
      ['instalar-abrir', 'Ábrela desde su icono y, en «¿No tienes cuenta?», toca «Créala».'],
    ],
  },
};

// ---------- Cuentas pequeñas ----------

/** x, pero sin pasar de a ni de b. */
const limitar = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
/** El punto que está a t del camino de a a b (t = 0, a; t = 1, b). */
const mezclar = (a, b, t) => a + (b - a) * t;
/** Arranca y frena despacio. */
const suave = (t) => t * t * (3 - 2 * t);
/** Se pasa un poco y vuelve, como un muelle (la olla al caer). */
const conRebote = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/**
 * Dónde está el gorro cuando ha hecho t de un camino que va de a a b pasando
 * por los puntos de via. Mido lo que mide cada tramo y reparto t según lo
 * largos que son: así anda siempre a la misma velocidad.
 * @param {number[]} a
 * @param {number[]} b
 * @param {number[][] | undefined} via
 * @param {number} t De 0 a 1.
 * @returns {number[]} [x, y]
 */
function enCamino(a, b, via, t) {
  const puntos = [a, ...(via ?? []), b];
  const tramos = puntos.slice(1).map((p, k) => Math.hypot(p[0] - puntos[k][0], p[1] - puntos[k][1]));
  let falta = t * tramos.reduce((suma, largo) => suma + largo, 0);
  for (let n = 0; n < tramos.length; n++) {
    if (falta <= tramos[n] || n === tramos.length - 1) {
      const f = tramos[n] ? limitar(falta / tramos[n]) : 1;
      return [mezclar(puntos[n][0], puntos[n + 1][0], f), mezclar(puntos[n][1], puntos[n + 1][1], f)];
    }
    falta -= tramos[n];
  }
  return b;
}

// ---------- Las piezas de la página ----------

/**
 * Una imagen de la cocina (decorativa: alt vacío), todavía sin src: la
 * dirección se queda en data-src y la pide pedirCapas() cuando ya ha llegado
 * la portada (D-83).
 * @param {string} nombre 'cocina', 'gorro-saluda'… (sin .webp)
 * @param {string} clase
 * @param {number} ancho
 * @param {number} alto
 * @returns {HTMLImageElement}
 */
function crearImagen(nombre, clase, ancho, alto) {
  return el('img', { class: clase, 'data-src': `${IMAGENES}${nombre}.webp`, alt: '', width: ancho, height: alto, decoding: 'async' });
}

/**
 * La portada: lo primero que se ve y lo más grande (el LCP). Se pide ya y
 * con prioridad, y en el móvil la de 1536 px, que pesa la mitad: allí se ve
 * a unos 1250 px como mucho; en el ordenador sigue bajando la de 2048 (D-83).
 * sizes es "105vw" y no "100vw" porque en el móvil la cocina sale un poco más
 * ancha que la pantalla (380 px en una de 375). Con 100vw, Chrome la contaba
 * como ampliada, le restaba tamaño y el LCP pasaba a la cocina de debajo,
 * que llega después.
 * @returns {HTMLImageElement}
 */
function crearPortada() {
  return el('img', {
    class: 'landing__capa landing__portada',
    src: `${IMAGENES}cocina-portada.webp`,
    srcset: `${IMAGENES}cocina-portada-1536.webp 1536w, ${IMAGENES}cocina-portada.webp 2048w`,
    sizes: '105vw',
    alt: '',
    width: LADO,
    height: LADO,
    decoding: 'async',
    fetchpriority: 'high',
  });
}

/**
 * Una captura de la app, en claro o en oscuro según el sistema (<picture>),
 * y de 375 o 750 px según la pantalla (srcset): el navegador baja solo una.
 * @param {string} nombre 'producto', 'pronto'…
 * @param {string} alt Qué enseña.
 * @returns {HTMLPictureElement}
 */
function crearCaptura(nombre, alt) {
  const fuentes = (modo) =>
    `${IMAGENES}captura-${nombre}-${modo}-375.webp 375w, ${IMAGENES}captura-${nombre}-${modo}-750.webp 750w`;
  return el(
    'picture',
    { class: 'landing__captura' },
    el('source', { media: '(prefers-color-scheme: dark)', srcset: fuentes('oscuro'), sizes: ANCHO_CAPTURA }),
    el('img', {
      src: `${IMAGENES}captura-${nombre}-claro-375.webp`,
      srcset: fuentes('claro'),
      sizes: ANCHO_CAPTURA,
      width: 375,
      height: 812,
      alt,
      loading: 'lazy',
      decoding: 'async',
    })
  );
}

/**
 * Un iPhone dibujado con CSS (el marco y la isla) con algo dentro.
 * @param {Node[]} contenido
 * @returns {HTMLDivElement}
 */
function crearTelefono(contenido) {
  return el('div', { class: 'telefono' }, el('div', { class: 'telefono__pantalla' }, contenido));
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
      // Cada paso, una tarjeta retro (como el bocadillo) con su número, el
      // dibujo y el texto. El número es decorativo: el <ol> ya los cuenta.
      sistema.pasos.map(([dibujo, texto], n) =>
        el(
          'li',
          { class: 'landing__retro landing__instalar-paso' },
          el('span', { class: 'landing__numero', 'aria-hidden': 'true' }, String(n + 1)),
          crearIlustracion(dibujo, 'landing__icono-instalar'),
          el('p', {}, texto)
        )
      )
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
    // En el iPhone, Safari y la app instalada no comparten la sesión: quien
    // crea la cuenta en Safari tiene que volver a entrar en la app.
    el('p', { class: 'landing__retro landing__consejo' }, 'Instálala antes de crear tu cuenta: así solo tienes que entrar una vez.'),
    el('div', { class: 'landing__sistemas', role: 'group', 'aria-label': 'Tu móvil' }, botones.ios, botones.android),
    paneles.ios,
    paneles.android
  );
}

/**
 * @returns {import('../router.js').Vista}
 */
export function pantallaLanding() {
  // ---------- La cocina: las capas, de atrás adelante ----------
  // La olla y el gorro van entre la cocina y la mesa; si el gorro pasa por
  // detrás de la mesa, le pongo .detras y baja por debajo de ella.
  const nombresPosturas = Object.keys(POSTURAS);
  const imagenesGorro = nombresPosturas.map((postura) => crearImagen(`gorro-${postura}`, 'landing__postura', POSTURAS[postura], 563));
  const gorro = el('div', { class: 'landing__gorro' }, imagenesGorro);
  const olla = el('div', { class: 'landing__olla-personaje' }, crearImagen('olla-personaje', '', 473, 683));
  const portada = crearPortada();
  const camara = el(
    'div',
    { class: 'landing__camara' },
    crearImagen('cocina', 'landing__capa', LADO, LADO),
    olla,
    gorro,
    crearImagen('cocina-mesa', 'landing__mesa', 270, 257),
    portada
  );
  // Las demás capas, cuando la portada ya se ha pintado (o ha fallado): debajo
  // de ella no se ven, y pedidas a la vez se repartían la red con ella (D-83).
  // Espero a que esté decodificada y a dos fotogramas: si la cocina de debajo
  // se pintara en el mismo, Chrome la tomaría a ella como LCP. Quito el
  // data-src para no pedirlas dos veces.
  const pedirCapas = () => {
    for (const imagen of camara.querySelectorAll('img[data-src]')) {
      imagen.src = imagen.dataset.src;
      imagen.removeAttribute('data-src');
    }
  };
  const trasPintarse = () => requestAnimationFrame(() => requestAnimationFrame(pedirCapas));
  portada.addEventListener('load', () => portada.decode().then(trasPintarse, trasPintarse), { once: true });
  portada.addEventListener('error', pedirCapas, { once: true });

  // El bocadillo y el círculo van fuera de la cámara: así el texto se lee
  // igual de grande con cualquier zoom.
  const bocadillo = el('p', { class: 'landing__bocadillo' });
  const iris = el('div', { class: 'landing__iris' });
  const escena = el('div', { class: 'landing__escena', 'aria-hidden': 'true' }, camara, bocadillo, iris);

  // ---------- Las paradas: una tarjeta por pantalla ----------
  /**
   * Voy hasta un nodo (una parada o "Instálala"), hacia abajo o hacia
   * arriba: suave, o de golpe con "Reducir movimiento". El snap lo deja bien
   * clavado. Uso `reducir`, que se crea más abajo: no pasa nada, porque solo
   * lo leo al tocar un botón y para entonces ya existe.
   * @param {Element} nodo
   */
  const llevarA = (nodo) => nodo.scrollIntoView({ behavior: reducir.matches ? 'auto' : 'smooth' });

  /**
   * Abajo de cada paso, dos botones: "⌃ Anterior" (en blanco), que vuelve a
   * la parada de antes, y "Siguiente ⌄" (relleno), que dice que hay que
   * seguir bajando y lleva a la siguiente. `paradas` también se crea más
   * abajo, igual que `reducir`.
   * @param {number} i El número de la parada en la que está.
   * @returns {HTMLDivElement}
   */
  const crearNavegacion = (i) =>
    el(
      'div',
      { class: 'landing__navegacion' },
      el(
        'button',
        { type: 'button', class: 'landing__siguiente landing__siguiente--atras', onclick: () => llevarA(paradas[i - 1]) },
        crearIcono('arriba'),
        'Anterior'
      ),
      el(
        'button',
        { type: 'button', class: 'landing__siguiente', onclick: () => llevarA(paradas[i + 1]) },
        'Siguiente',
        crearIcono('abajo')
      )
    );

  const presentacion = el(
    'div',
    { class: 'landing__parada landing__parada--portada' },
    el(
      'div',
      { class: 'landing__tarjeta landing__presentacion' },
      el('p', { class: 'landing__marca' }, el('img', { src: '/iconos/icono.svg', alt: '', width: 36, height: 36 }), 'Stockpot'),
      el('h1', { id: 'landing-titulo', class: 'landing__titulo' }, 'Tu cocina, bajo control'),
      el(
        'p',
        { class: 'landing__lema' },
        '¿Quedan huevos? ¿Caduca el yogur? Stockpot lo sabe antes que tú, y te dice qué cocinar con lo que hay en casa.'
      ),
      // Lo primero, "Cómo funciona" (el botón principal); "Crear cuenta", en
      // blanco. "Entrar" ya no está aquí: quien tiene cuenta lo encuentra en
      // "¿Empezamos?", al final.
      el(
        'div',
        { class: 'landing__botones' },
        el(
          'button',
          { type: 'button', class: 'boton boton--primario', onclick: () => llevarA(paradas[1]) },
          'Cómo funciona',
          crearIcono('abajo')
        ),
        el('a', { class: 'boton boton--secundario', href: '/registro' }, 'Crear cuenta')
      )
    )
  );

  const pasos = PASOS.map((paso, i) =>
    el(
      'li',
      { class: 'landing__parada' },
      el(
        'article',
        { class: 'landing__tarjeta landing__paso' },
        el('span', { class: 'landing__numero', 'aria-hidden': 'true' }, String(i + 1)),
        el('h3', { class: 'landing__paso-titulo' }, paso.titulo),
        el('p', { class: 'landing__paso-texto' }, paso.texto),
        el(
          'div',
          { class: 'landing__ventana' },
          crearTelefono([crearCaptura(paso.captura, paso.alt), ...(paso.aviso ? [crearNotificacion()] : [])])
        ),
        crearNavegacion(i + 1)
      )
    )
  );

  // "Instálala" la creo aquí (y no al montar la página) porque el botón del
  // final tiene que saber adónde bajar.
  const instalar = crearInstalar();

  // La última parada no tiene tarjeta: el círculo se cierra sobre la olla y,
  // cuando ya está cerrado, aparece debajo este botón, que baja a la guía
  // (pintar() le pone .visible).
  const aInstalar = el(
    'button',
    { type: 'button', class: 'landing__a-instalar', onclick: () => llevarA(instalar) },
    '¡Instálala en tu smartphone!',
    crearIcono('abajo')
  );
  const final = el('div', { class: 'landing__parada landing__parada--final' }, aInstalar);

  // Las paradas en el mismo orden que PARADAS: la tarjeta de cada una me dice
  // lo que tapa (la del final es null: no tapa nada).
  const paradas = [presentacion, ...pasos, final];
  const tarjetas = paradas.map((parada) => parada.querySelector('.landing__tarjeta'));

  const recorrido = el(
    'section',
    { class: 'landing__recorrido', 'aria-labelledby': 'landing-titulo' },
    escena,
    presentacion,
    el('h2', { class: 'solo-lector' }, 'Cómo funciona'),
    el('ol', { class: 'landing__pasos' }, pasos),
    final
  );

  // Al final, "Volver arriba ⌃": a la portada, arriba del todo. La portada
  // empieza en el 0 (sube una pantalla con su margin-top), así que me basta
  // con llevarla a la pantalla.
  const pie = el(
    'footer',
    { class: 'landing__seccion landing__pie' },
    el(
      'button',
      { type: 'button', class: 'landing__siguiente landing__siguiente--atras', onclick: () => llevarA(presentacion) },
      crearIcono('arriba'),
      'Volver arriba'
    ),
    el('p', {}, el('a', { href: '/privacidad' }, 'Privacidad'))
  );

  // "¿Empezamos?" va después de "Instálala": en el iPhone, Safari y la app
  // instalada no comparten la sesión, así que mejor instalar y crear la
  // cuenta ya dentro de la app.
  const empezar = el(
    'section',
    { class: 'landing__seccion landing__final', 'aria-labelledby': 'landing-final' },
    el(
      'div',
      { class: 'landing__retro landing__final-tarjeta' },
      el('h2', { id: 'landing-final', class: 'landing__subtitulo' }, '¿Empezamos?'),
      el('p', { class: 'landing__entradilla' }, 'En el móvil, crea la cuenta desde la app ya instalada.'),
      el('a', { class: 'boton boton--primario', href: '/registro' }, 'Crear cuenta'),
      el('p', {}, '¿Ya tienes cuenta? ', el('a', { href: '/entrar' }, 'Entra'))
    )
  );

  // Después del recorrido, "Instálala", "¿Empezamos?" y el pie, sobre los
  // mismos rayos que la cocina.
  const fondo = el('div', { class: 'landing__fondo' }, instalar, empezar, pie);
  const contenido = el('div', { class: 'landing' }, recorrido, fondo);

  // ---------- El movimiento ----------
  const reducir = matchMedia('(prefers-reduced-motion: reduce)');
  const ancha = matchMedia(ANCHA);
  const N = PARADAS.length;

  /**
   * El encuadre de cada parada: s, el zoom; c, el centro de su caja (en px
   * de la imagen); a, dónde quiero ese centro en la pantalla, y r, el radio
   * del círculo del final (0 en las demás). Lo recalculo si cambia el tamaño.
   * @type {{ s: number, c: number[], a: number[], r: number }[]}
   */
  let encuadres = [];
  /** Por dónde va la cámara: 2,5 es a medio camino entre la parada 2 y la 3. */
  let q = 0;
  /** El viaje en marcha: de dónde sale, adónde va y cuándo empezó. */
  let desde = 0;
  let hacia = 0;
  let inicio = 0;
  let fotograma = 0;
  /** Hacia dónde mira el gorro (1, derecha; -1, izquierda), qué pie lleva delante y desde cuándo. */
  let mira = 1;
  let pieDerecho = true;
  let ultimoPaso = 0;
  let posturaPuesta = '';
  let textoPuesto = '';

  /**
   * Calculo el encuadre de cada parada. La caja tiene que caber en lo que
   * deja libre su tarjeta: en el móvil, lo de encima de la tarjeta; en el
   * ordenador, lo de su izquierda. El zoom es lo que cabe por lo ancho o por
   * lo alto (lo que llegue antes, con un poco de aire y nunca más que
   * ZOOM_MAXIMO).
   */
  function medir() {
    const ancho = escena.clientWidth;
    const alto = escena.clientHeight;
    encuadres = PARADAS.map((parada, i) => {
      const tarjeta = tarjetas[i];
      const [x0, y0, x1, y1] = parada.caja;
      // Sin tarjeta (el final), el círculo y el botón van aparte.
      if (!tarjeta) return medirFinal(ancho, alto, Math.max(x1 - x0, y1 - y0), [(x0 + x1) / 2, (y0 + y1) / 2]);
      const libre = ancha.matches
        ? { ancho: Math.max(ancho - tarjeta.offsetWidth - ancho * 0.1, 260), alto: alto - 40 }
        : { ancho, alto: Math.max(alto - tarjeta.offsetHeight - 40, 200) };
      return {
        s: Math.min((libre.ancho / (x1 - x0)) * 0.94, (libre.alto / (y1 - y0)) * 0.94, ZOOM_MAXIMO),
        c: [(x0 + x1) / 2, (y0 + y1) / 2],
        a: [libre.ancho / 2, (ancha.matches ? 20 : 0) + libre.alto / 2],
        r: 0,
      };
    });
  }

  /**
   * El encuadre del final: el círculo (de radio r) y, debajo, el botón de
   * "Instálala", los dos juntos centrados en la pantalla. La olla tiene que
   * caber en el círculo, así que el zoom sale de su tamaño.
   * @param {number} ancho El de la escena.
   * @param {number} alto
   * @param {number} lado El lado más largo de la caja de la olla (en px de la imagen).
   * @param {number[]} c El centro de esa caja.
   */
  function medirFinal(ancho, alto, lado, c) {
    const r = Math.min(ancho, alto) * RADIO_FINAL;
    const separacion = 24;
    // Lo de arriba del grupo (círculo + separación + botón), para centrarlo.
    const arriba = (alto - (2 * r + separacion + aInstalar.offsetHeight)) / 2;
    aInstalar.style.top = `${(arriba + 2 * r + separacion).toFixed(1)}px`;
    return {
      s: Math.min((2 * r * 0.9) / lado, ZOOM_MAXIMO),
      c,
      a: [ancho / 2, arriba + r],
      r,
    };
  }

  /**
   * El gorro, en una postura: enseño su imagen y escondo las otras (están
   * todas cargadas, así que cambiar no parpadea).
   * @param {string} postura
   */
  function ponerPostura(postura) {
    if (postura === posturaPuesta) return;
    posturaPuesta = postura;
    imagenesGorro.forEach((imagen, i) => imagen.classList.toggle('activa', nombresPosturas[i] === postura));
  }

  /**
   * Pinto lo que se ve entre la parada i y la siguiente, avanzado e (de 0 a
   * 1). Es la misma cuenta para la cámara, el gorro, la olla y el círculo.
   * @param {number} i
   * @param {number} e
   * @param {boolean} enMarcha Si va de camino (anda y no habla).
   */
  function pintar(i, e, enMarcha) {
    const A = encuadres[i];
    const B = encuadres[i + 1];

    // La cámara: el zoom se mezcla en escala logarítmica (de ×1 a ×2 se siente
    // igual de rápido que de ×2 a ×4) y el translate deja el centro de la caja
    // donde toca. Con transform-origin en la esquina (0 0), un punto (x, y)
    // acaba en (translate + zoom · x).
    const s = Math.exp(mezclar(Math.log(A.s), Math.log(B.s), e));
    const tx = mezclar(A.a[0], B.a[0], e) - s * mezclar(A.c[0], B.c[0], e);
    const ty = mezclar(A.a[1], B.a[1], e) - s * mezclar(A.c[1], B.c[1], e);
    camara.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${s.toFixed(4)})`;

    // La portada (la cocina con el gorro sentado) se cambia por la cocina
    // vacía y el gorro de pie en un instante, en el mismo sitio.
    const fundido = i === 0 ? limitar(e / 0.06) : 1;
    portada.style.opacity = String(1 - fundido);
    gorro.style.opacity = String(fundido);

    // El gorro. En el primer tramo, primero baja de un salto de la mesa
    // (PARADAS[0].baja) y luego anda; en los demás, anda de una parada a la otra.
    const PA = PARADAS[i];
    const PB = PARADAS[i + 1];
    const bajando = i === 0 && e < SALTO;
    const donde = (t) => {
      if (i !== 0) return enCamino(PA.gorro, PB.gorro, PB.via, t);
      if (t < SALTO) return enCamino(PA.gorro, PA.baja, undefined, t / SALTO);
      return enCamino(PA.baja, PB.gorro, PB.via, (t - SALTO) / (1 - SALTO));
    };
    const [gx, gy] = donde(e);
    // Mira hacia donde va: comparo dónde estaba un poco antes y dónde estará un poco después.
    const [antes] = donde(Math.max(e - 0.02, 0));
    const [despues] = donde(Math.min(e + 0.02, 1));
    if (enMarcha && !bajando && Math.abs(despues - antes) > 0.5) mira = despues > antes ? 1 : -1;
    const alto = bajando ? Math.sin((e / SALTO) * Math.PI) * 40 : 0;
    // Al salir de la portada mide como el sentado y se va haciendo pequeño mientras se aleja.
    const tam = i === 0 ? mezclar(TAMANO_PORTADA, 1, suave(e)) : 1;
    gorro.style.transform = `translate(${gx.toFixed(1)}px, ${(gy - alto).toFixed(1)}px) scale(${(tam * mira).toFixed(3)}, ${tam.toFixed(3)})`;
    gorro.classList.toggle('detras', !bajando && gy < MESA.fondo && gx > MESA.x0 && gx < MESA.x1);

    const cerca = PARADAS[Math.round(i + e)];
    if (enMarcha && !bajando) {
      // Anda: los dos pies, alternos cada PASO_MS.
      const ahora = performance.now();
      if (ahora - ultimoPaso > PASO_MS) {
        pieDerecho = !pieDerecho;
        ultimoPaso = ahora;
      }
      ponerPostura(pieDerecho ? 'anda1' : 'anda2');
    } else {
      ponerPostura(bajando ? 'saluda' : cerca.postura);
    }
    gorro.classList.toggle('andando', enMarcha && !bajando);

    // El bocadillo, solo con el gorro parado, a su derecha (sin salirse de la pantalla).
    if (cerca.dice !== textoPuesto) {
      textoPuesto = cerca.dice;
      bocadillo.textContent = cerca.dice;
    }
    const bx = limitar(tx + s * (gx + 30), 8, escena.clientWidth - bocadillo.offsetWidth - 8);
    const by = ty + s * (gy - alto - ALTO_GORRO * tam * 0.92);
    bocadillo.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px) translateY(-100%)`;
    bocadillo.classList.toggle('visible', !enMarcha && fundido === 1 && cerca.dice !== '');

    // La olla no está hasta los fogones (la parada 3): sale de un salto al llegar.
    const llegada = limitar((i + e - 2.35) / 0.55);
    olla.style.opacity = llegada > 0 ? '1' : '0';
    olla.style.transform = `translateY(${((1 - llegada) * -40).toFixed(1)}px) scale(${(llegada < 1 ? conRebote(llegada) : 1).toFixed(3)})`;

    // El final: el círculo se cierra sobre la olla (con "Reducir movimiento", no).
    const ix = tx + s * OLLA.pie[0];
    const iy = ty + s * (OLLA.pie[1] - OLLA.alto / 2);
    let radio = null;
    if (i === N - 2 && !reducir.matches) {
      const g = suave(limitar((e - 0.3) / 0.7));
      const w = escena.clientWidth;
      const h = escena.clientHeight;
      // Empieza tan grande que no se ve: lo que hay hasta la esquina más lejana.
      const lejos = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - ix, y - iy))) + 4;
      radio = mezclar(lejos, B.r, g);
    }
    // Con el círculo ya cerrado (parado en la última parada), aparece el
    // botón de "Instálala". Con "Reducir movimiento" no hay círculo, pero el
    // botón sale igual.
    aInstalar.classList.toggle('visible', !enMarcha && i + e > N - 1.01);
    iris.style.setProperty('--iris-radio', radio === null ? '300vmax' : `${radio.toFixed(1)}px`);
    iris.style.setProperty('--iris-x', `${ix.toFixed(1)}px`);
    iris.style.setProperty('--iris-y', `${iy.toFixed(1)}px`);
  }

  /** Pinto el punto q del recorrido (entre dos paradas, o en una). */
  function pintarEn(punto, enMarcha) {
    const i = Math.min(Math.floor(punto), N - 2);
    pintar(i, punto - i, enMarcha);
  }

  /**
   * Un fotograma del viaje: cuánto tiempo ha pasado de lo que dura, con una
   * curva que arranca y frena despacio, y pinto ese punto. Si no ha
   * llegado, pido el siguiente.
   * @param {number} ahora
   */
  function avanzar(ahora) {
    const dura = DURACION * Math.max(1, Math.abs(hacia - desde) * 0.6);
    const t = limitar((ahora - inicio) / dura);
    const curva = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    q = mezclar(desde, hacia, curva);
    pintarEn(q, t < 1);
    fotograma = t < 1 ? requestAnimationFrame(avanzar) : 0;
  }

  /**
   * Voy a una parada. Con "Reducir movimiento", de golpe; si no, desde donde
   * esté la cámara ahora (aunque vaya de camino a otra).
   * @param {number} indice
   */
  function irA(indice) {
    pasos.forEach((paso, i) => paso.classList.toggle('activa', i === indice - 1));
    if (reducir.matches) {
      cancelAnimationFrame(fotograma);
      fotograma = 0;
      q = indice;
      pintarEn(q, false);
      return;
    }
    // Ya voy hacia ella, o ya estoy en ella: no hago nada.
    if (indice === hacia && (fotograma || q === indice)) return;
    desde = q;
    hacia = indice;
    inicio = performance.now();
    if (!fotograma) fotograma = requestAnimationFrame(avanzar);
  }

  /** @type {{ disconnect(): void }[]} */
  let observadores = [];

  return {
    titulo: 'Tu cocina, bajo control',
    portada: true,
    contenido,
    // Empiezo a mirar el scroll cuando la pantalla ya está puesta (antes no hay medidas).
    alMostrar() {
      // La página se clava en cada parada; lo quito al salir (alSalir).
      document.documentElement.classList.add('landing-encaja');
      medir();
      pintarEn(q, false);

      // 1) Lo que entra en pantalla, una sola vez: los iPhone de los pasos
      //    aparecen y los dibujos de "Instálala" se trazan.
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
      for (const nodo of contenido.querySelectorAll('.landing__ventana, .landing__instalar .ilustracion-hueco')) {
        entradas.observe(nodo);
      }

      // 2) Qué parada está en el medio: con rootMargin recorto la zona que
      //    miro a una franja del 10 % en el centro; la que la cruza manda.
      const centro = new IntersectionObserver(
        (cambios) => {
          for (const cambio of cambios) {
            if (cambio.isIntersecting) irA(paradas.indexOf(cambio.target));
          }
        },
        { rootMargin: '-45% 0px -45% 0px' }
      );
      for (const parada of paradas) centro.observe(parada);

      // 3) Si cambia el tamaño (girar el móvil, la ventana del ordenador),
      //    los encuadres ya no valen: los recalculo y repinto donde esté.
      const tamano = new ResizeObserver(() => {
        medir();
        pintarEn(q, Boolean(fotograma));
      });
      tamano.observe(escena);

      // 4) Si alguien cambia "Reducir movimiento" con la página abierta.
      const alCambiarMovimiento = () => irA(Math.round(hacia));
      reducir.addEventListener('change', alCambiarMovimiento);

      observadores = [
        entradas,
        centro,
        tamano,
        { disconnect: () => reducir.removeEventListener('change', alCambiarMovimiento) },
      ];
    },
    alSalir() {
      cancelAnimationFrame(fotograma);
      fotograma = 0;
      document.documentElement.classList.remove('landing-encaja');
      for (const observador of observadores) observador.disconnect();
    },
  };
}
