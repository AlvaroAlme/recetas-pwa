/**
 * @file La landing (P-36, D-71 y D-73): qué es Stockpot y cómo se usa, para
 * quien llega sin cuenta. Sale en "/" cuando no hay sesión y la app no está
 * instalada (lo decide pantallaPortada() en app.js).
 *
 * La portada es una nevera dibujada (D-73). Se queda fija (sticky) mientras
 * los textos pasan a su lado (ordenador) o por debajo (móvil), y el texto que
 * cruza el medio de la pantalla decide la "escena":
 * - arriba, la nevera cerrada con el titular y los botones;
 * - pasos 1 a 4: la puerta se abre girando sobre la bisagra y la cámara se
 *   acerca a cada producto (huevos, espinacas, calabaza y el menú por dentro
 *   de la puerta);
 * - paso 5: la puerta se cierra y la cámara va a la lista pegada fuera;
 * - al acabar, la cámara se aleja.
 * La "cámara" es un div con todo el dibujo dentro al que le cambio
 * translate y scale. Yo solo calculo números y los paso al CSS con
 * variables; el movimiento (las transiciones) está en landing.css, y con
 * "Reducir movimiento" no hay zoom: resalto el producto con un marco quieto.
 */
import { crearIlustracion, marcarVisto } from '../componentes/ilustraciones.js';
import { el } from '../dom.js';

const CAPTURAS = '/img/landing/';

/** Lo ancho que se ve una captura dentro de su iPhone pequeño, para que el navegador elija 375 o 750. */
const ANCHO_CAPTURA = '160px';

/** Los grados que gira la puerta al abrirse: el mismo número que en landing.css (.nevera--abierta). */
const GIRO_PUERTA = 112;

/** Lo que tardan la puerta y la cámara (en landing.css, 1 s y 0,8 s): lo que espera una a la otra. */
const DURACION_PUERTA = 1000;
const DURACION_CAMARA = 800;

/** Cuánto de la escena ocupa el producto al acercarme (el resto es aire alrededor). */
const AIRE = 0.75;

/** El zoom máximo: más cerca, en el móvil, el producto llenaba la escena y ya no se veía la nevera. */
const ZOOM_MAXIMO = 2.4;

/**
 * Los cinco productos de la nevera, en orden. Cada uno con:
 * - su texto y su captura (con el alt de lo que enseña);
 * - escena: dónde mira la cámara. "foco" es el centro del producto y
 *   "area" lo que ocupa (ancho y alto), las dos en las unidades del dibujo
 *   (el viewBox de los SVG, 200 × 400); "abierta", cómo está la puerta, y
 *   "enLaPuerta", si el producto está por dentro de la puerta (el menú).
 * "aviso": su iPhone enseña la notificación de que algo caduca (paso 2).
 */
const PRODUCTOS = [
  {
    titulo: 'Apunta lo que compras',
    texto: 'Vuelves del súper, le haces una foto al ticket y cada cosa va a su sitio: nevera, despensa o congelador.',
    captura: 'producto',
    alt: 'Nuevo producto en Stockpot: la leche y el arroz ya apuntados y el yogur a medias, para añadir los tres de una vez.',
    escena: { abierta: true, foco: [74, 90], area: [110, 70] },
  },
  {
    titulo: 'Te avisa de lo que caduca',
    texto: '¿Esas espinacas del fondo? Te avisa a tiempo, para que acaben en el plato y no en la basura.',
    captura: 'pronto',
    alt: 'Usar pronto: la pechuga de pollo ya caducada, las espinacas que caducan hoy y el yogur, que caduca mañana.',
    aviso: true,
    escena: { abierta: true, foco: [140, 180], area: [96, 100] },
  },
  {
    titulo: 'Cocina con lo que tienes',
    texto: 'Abres la nevera y no se te ocurre nada: el Ayudante mira lo que hay y te propone un plato.',
    captura: 'ayudante',
    alt: 'El Ayudante contesta qué hacer para cenar: una crema de calabaza y espinacas con lo que hay en casa.',
    escena: { abierta: true, foco: [95, 342], area: [125, 60] },
  },
  {
    titulo: 'Planifica la semana',
    texto: 'Decide qué coméis cada día con las recetas que ya tienes.',
    captura: 'semana',
    alt: 'Semana: la comida y la cena de cada día, empezando por el lunes.',
    escena: { abierta: true, foco: [100, 98], area: [120, 120], enLaPuerta: true },
  },
  {
    titulo: 'Lo que falta, a la lista',
    texto: 'Lo que se acaba y lo que piden las recetas de la semana va solo a la lista, compartida con tu casa.',
    captura: 'lista',
    alt: 'Lista de la compra: patatas, plátanos, café y pan, para todos los de casa.',
    escena: { abierta: false, foco: [106, 132], area: [100, 130] },
  },
];

/**
 * Todas las escenas en el orden del scroll: la portada (la nevera cerrada y
 * entera), los cinco productos y el final (cerrada y entera otra vez). Sin
 * "foco", la cámara enseña la nevera entera.
 */
const ESCENAS = [{ abierta: false }, ...PRODUCTOS.map((producto) => producto.escena), { abierta: false }];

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
 * Todas son lazy: ninguna está arriba del todo.
 * @param {string} nombre 'producto', 'pronto'…
 * @param {string} alt Qué enseña.
 * @returns {HTMLPictureElement}
 */
function crearCaptura(nombre, alt) {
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
  // ---------- La nevera ----------
  // Tres dibujos que encajan: el cuerpo por dentro y la puerta, que tiene dos
  // caras (por fuera y por dentro) pegadas espalda con espalda.
  const cuerpo = crearIlustracion('nevera-cuerpo', 'nevera__cuerpo');
  const fuera = crearIlustracion('nevera-puerta', 'nevera__cara');
  const dentro = crearIlustracion('nevera-puerta-dentro', 'nevera__cara nevera__cara--dentro');
  const resalte = el('div', { class: 'nevera__resalte' });
  const nevera = el('div', { class: 'nevera' }, cuerpo, el('div', { class: 'nevera__puerta' }, fuera, dentro), resalte);
  const camara = el('div', { class: 'landing__camara' }, nevera);
  const escenario = el('div', { class: 'landing__escena', 'aria-hidden': 'true' }, camara);

  // ---------- Los textos que pasan al lado ----------
  const presentacion = el(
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
  );

  const pasos = PRODUCTOS.map((producto, i) =>
    el(
      'li',
      { class: 'landing__paso' },
      el('span', { class: 'landing__numero', 'aria-hidden': 'true' }, String(i + 1)),
      el('h3', { class: 'landing__paso-titulo' }, producto.titulo),
      el('p', { class: 'landing__paso-texto' }, producto.texto),
      el(
        'div',
        { class: 'landing__ventana' },
        crearTelefono([crearCaptura(producto.captura, producto.alt), ...(producto.aviso ? [crearNotificacion()] : [])])
      )
    )
  );

  // Un hueco vacío después del paso 5: cuando pasa por el medio, la cámara
  // se aleja (la última escena) antes de que la nevera se vaya hacia arriba.
  const fin = el('div', { class: 'landing__fin', 'aria-hidden': 'true' });

  const textos = el(
    'div',
    { class: 'landing__textos' },
    presentacion,
    el('h2', { class: 'solo-lector' }, 'Cómo funciona'),
    el('ol', { class: 'landing__pasos' }, pasos),
    fin
  );

  // Lo que va pasando por el medio, en el mismo orden que ESCENAS.
  const marcas = [presentacion, ...pasos, fin];

  const recorrido = el(
    'section',
    { class: 'landing__recorrido', 'aria-labelledby': 'landing-titulo' },
    escenario,
    textos
  );

  const final = el(
    'section',
    { class: 'landing__seccion landing__final', 'aria-labelledby': 'landing-final' },
    el(
      'div',
      { class: 'landing__final-cabecera' },
      crearIlustracion('olla', 'landing__olla'),
      el('h2', { id: 'landing-final', class: 'landing__subtitulo' }, '¿Empezamos?')
    ),
    el('a', { class: 'boton boton--primario', href: '/registro' }, 'Crear cuenta'),
    el('p', {}, '¿Ya tienes cuenta? ', el('a', { href: '/entrar' }, 'Entra')),
    el('p', {}, el('a', { href: '/privacidad' }, 'Privacidad'))
  );

  const contenido = el('div', { class: 'landing' }, recorrido, crearInstalar(), final);

  // ---------- El movimiento ----------
  const reducir = matchMedia('(prefers-reduced-motion: reduce)');

  /** La escena que toca ahora (la del texto que está en el medio). */
  let actual = 0;
  /** La escena en la que está la cámara (puede ir por detrás de "actual" mientras espera a la puerta). */
  let camaraEn = 0;
  let puertaAbierta = false;
  /** El temporizador de la espera entre la puerta y la cámara. */
  let espera = 0;

  /** @type {{ disconnect(): void }[]} */
  let observadores = [];

  /**
   * Dónde cae un punto del dibujo dentro de la nevera, en px.
   * Lo normal es una regla de tres: el dibujo mide 200 de ancho y la nevera,
   * nevera.offsetWidth. Lo difícil es el menú, que va por dentro de la
   * puerta abierta: la puerta está girada y, con la perspectiva, lo que se
   * acerca a ti se ve más grande. Así que hago la cuenta que hace el
   * navegador:
   * 1) Giro: por dentro, la bisagra queda a la izquierda del dibujo, así que
   *    la x del dibujo es la distancia del punto a la bisagra ("brazo").
   *    Girando GIRO_PUERTA grados, el punto queda a brazo · cos(giro) de la
   *    bisagra en horizontal (el coseno de 112° es negativo: a la derecha de
   *    la nevera) y a brazo · sen(giro) hacia mí (z).
   * 2) Perspectiva: lo que está a z px más cerca se ve
   *    perspectiva / (perspectiva − z) veces más grande, contando desde el
   *    centro de la nevera (perspective-origin, que es el 50 % 50 %).
   * @param {number} xDibujo En unidades del dibujo (de 0 a 200).
   * @param {number} yDibujo (de 0 a 400).
   * @param {boolean} [enLaPuerta] Si está por dentro de la puerta abierta.
   * @returns {number[]} [x, y] en px, desde la esquina de la nevera.
   */
  function proyectar(xDibujo, yDibujo, enLaPuerta = false) {
    const ancho = nevera.offsetWidth;
    const alto = nevera.offsetHeight;
    const escala = ancho / 200;
    const x = xDibujo * escala;
    const y = yDibujo * escala;
    if (!enLaPuerta) return [x, y];

    const giro = (GIRO_PUERTA * Math.PI) / 180;
    const xGirada = ancho - x * Math.cos(giro);
    const z = x * Math.sin(giro);
    const perspectiva = parseFloat(getComputedStyle(nevera).perspective);
    const aumento = perspectiva / (perspectiva - z);
    return [ancho / 2 + (xGirada - ancho / 2) * aumento, alto / 2 + (y - alto / 2) * aumento];
  }

  /**
   * La caja (en px de la nevera) que ocupa un rectángulo del dibujo: proyecto
   * sus cuatro esquinas y me quedo con lo que llega más a la izquierda, a la
   * derecha, arriba y abajo. Sin girar, sale el mismo rectángulo; por dentro
   * de la puerta, lo que se ve es un trapecio (lo cercano, más grande) y la
   * caja lo envuelve.
   * @param {number[]} centro [x, y] en unidades del dibujo.
   * @param {number[]} area [ancho, alto] en unidades del dibujo.
   * @param {boolean} [enLaPuerta]
   * @returns {{ izquierda: number, arriba: number, ancho: number, alto: number }}
   */
  function caja(centro, area, enLaPuerta = false) {
    const esquinas = [-1, 1].flatMap((lado) =>
      [-1, 1].map((altura) =>
        proyectar(centro[0] + (lado * area[0]) / 2, centro[1] + (altura * area[1]) / 2, enLaPuerta)
      )
    );
    const xs = esquinas.map(([x]) => x);
    const ys = esquinas.map(([, y]) => y);
    const izquierda = Math.min(...xs);
    const arriba = Math.min(...ys);
    return { izquierda, arriba, ancho: Math.max(...xs) - izquierda, alto: Math.max(...ys) - arriba };
  }

  /**
   * La nevera entera con la puerta abierta: el cuerpo más la puerta, que se
   * sale por la derecha y, como se acerca, también un poco por arriba y por
   * abajo.
   * @returns {{ izquierda: number, arriba: number, ancho: number, alto: number }}
   */
  function cajaAbierta() {
    const puerta = caja([100, 200], [200, 400], true);
    const arriba = Math.min(0, puerta.arriba);
    const derecha = Math.max(nevera.offsetWidth, puerta.izquierda + puerta.ancho);
    const abajo = Math.max(nevera.offsetHeight, puerta.arriba + puerta.alto);
    return { izquierda: 0, arriba, ancho: derecha, alto: abajo - arriba };
  }

  /**
   * Pongo la cámara (y el marco de "Reducir movimiento") en una escena.
   * Elijo qué enmarcar:
   * - con foco, el producto, para que ocupe el AIRE de la escena por lo
   *   ancho o por lo alto (lo que llegue antes, y nunca más que ZOOM_MAXIMO);
   * - con "Reducir movimiento" no me acerco: si la puerta está abierta,
   *   enmarco la nevera entera con su puerta (si no, se cortaba por la
   *   derecha) y el producto lo señala el marco quieto;
   * - si no, nada: la nevera cerrada, entera (zoom 1, sin mover).
   * El translate lleva el centro de lo enmarcado al centro de la escena: con
   * transform-origin en la esquina (0 0), un punto (x, y) acaba en
   * (translate + zoom · x), y quiero que acabe en el medio.
   * @param {number} indice
   */
  function ponerCamara(indice) {
    camaraEn = indice;
    const escena = ESCENAS[indice];
    const producto = escena.foco ? caja(escena.foco, escena.area, escena.enLaPuerta) : null;

    // El marco quieto rodea el producto (en px de la nevera: la cámara lo escala con ella).
    resalte.classList.toggle('activo', Boolean(producto));
    if (producto) {
      resalte.style.setProperty('--resalte-x', `${producto.izquierda}px`);
      resalte.style.setProperty('--resalte-y', `${producto.arriba}px`);
      resalte.style.setProperty('--resalte-ancho', `${producto.ancho}px`);
      resalte.style.setProperty('--resalte-alto', `${producto.alto}px`);
    }

    let marco = null;
    let aire = AIRE;
    let maximo = ZOOM_MAXIMO;
    if (producto && !reducir.matches) {
      marco = producto;
    } else if (escena.abierta) {
      marco = cajaAbierta();
      aire = 0.94;
      maximo = 1;   // solo alejarme, nunca acercarme
    }

    let zoom = 1;
    let x = 0;
    let y = 0;
    if (marco) {
      const anchoEscena = escenario.clientWidth;
      const altoEscena = escenario.clientHeight;
      zoom = Math.min((anchoEscena * aire) / marco.ancho, (altoEscena * aire) / marco.alto, maximo);
      // El centro, en px de la cámara: la nevera está centrada dentro.
      const cx = nevera.offsetLeft + marco.izquierda + marco.ancho / 2;
      const cy = nevera.offsetTop + marco.arriba + marco.alto / 2;
      x = anchoEscena / 2 - zoom * cx;
      y = altoEscena / 2 - zoom * cy;
    }

    camara.style.setProperty('--camara-x', `${x}px`);
    camara.style.setProperty('--camara-y', `${y}px`);
    camara.style.setProperty('--camara-zoom', String(zoom));
  }

  /**
   * Abro o cierro la puerta. Por dentro solo la trazo la primera vez que se
   * abre (antes no se ve).
   * @param {boolean} abierta
   */
  function ponerPuerta(abierta) {
    puertaAbierta = abierta;
    nevera.classList.toggle('nevera--abierta', abierta);
    if (abierta) marcarVisto(dentro);
  }

  /**
   * Voy a la escena del texto que pasa por el medio. Si la puerta tiene que
   * moverse, una cosa espera a la otra, para que nunca se crucen:
   * - si voy a acercarme a un producto, primero la puerta y luego la cámara;
   * - si voy a ver la nevera entera (arriba y al final), al revés: primero
   *   la cámara se aleja y luego la puerta se cierra.
   * Así, al subir con el scroll, el recorrido se deshace en el mismo orden.
   * @param {number} indice
   */
  function irA(indice) {
    if (indice === actual) return;
    actual = indice;
    clearTimeout(espera);
    const escena = ESCENAS[indice];

    if (escena.abierta === puertaAbierta || reducir.matches) {
      ponerPuerta(escena.abierta);
      ponerCamara(indice);
    } else if (escena.foco) {
      ponerPuerta(escena.abierta);
      espera = setTimeout(() => ponerCamara(indice), DURACION_PUERTA);
    } else {
      // Si la cámara ya estaba lejos (no le dio tiempo a acercarse), no espero.
      const yaLejos = !ESCENAS[camaraEn].foco;
      ponerCamara(indice);
      espera = setTimeout(() => ponerPuerta(escena.abierta), yaLejos ? 0 : DURACION_CAMARA);
    }
  }

  return {
    titulo: 'Tu cocina, bajo control',
    portada: true,
    contenido,
    // Empiezo a mirar el scroll cuando la pantalla ya está puesta.
    alMostrar() {
      // La nevera está arriba: se traza nada más llegar.
      marcarVisto(cuerpo);
      marcarVisto(fuera);

      // 1) Lo que entra en pantalla, una sola vez: los iPhone de los pasos
      //    aparecen y los dibujos de abajo se trazan.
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
      for (const nodo of contenido.querySelectorAll('.landing__ventana, .landing__instalar .ilustracion-hueco, .landing__olla')) {
        entradas.observe(nodo);
      }

      // 2) Qué texto está en el medio: con rootMargin recorto la zona que miro
      //    a una franja del 10 % en el centro; el que la cruza manda.
      const centro = new IntersectionObserver(
        (cambios) => {
          for (const cambio of cambios) {
            if (!cambio.isIntersecting) continue;
            const indice = marcas.indexOf(cambio.target);
            pasos.forEach((paso, i) => paso.classList.toggle('activa', i === indice - 1));
            irA(indice);
          }
        },
        { rootMargin: '-45% 0px -45% 0px' }
      );
      for (const marca of marcas) centro.observe(marca);

      // 3) Si cambia el tamaño (girar el móvil, la ventana del ordenador),
      //    los px de la cámara ya no valen: la recoloco donde esté.
      const tamano = new ResizeObserver(() => ponerCamara(camaraEn));
      tamano.observe(escenario);

      // 4) Si alguien cambia "Reducir movimiento" con la página abierta.
      const alCambiarMovimiento = () => ponerCamara(camaraEn);
      reducir.addEventListener('change', alCambiarMovimiento);

      observadores = [
        entradas,
        centro,
        tamano,
        { disconnect: () => reducir.removeEventListener('change', alCambiarMovimiento) },
      ];
    },
    alSalir() {
      clearTimeout(espera);
      for (const observador of observadores) observador.disconnect();
    },
  };
}
