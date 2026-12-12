/**
 * @file Las estadísticas de uso con Google Analytics 4 (D-82).
 *
 * Consent Mode v2 en modo básico: hasta que la persona dice "Aceptar" no se
 * carga nada de Google, ni gtag.js ni una sola petición. Con "Aceptar" (y
 * solo en stockpot.es) añado el script de Google y le mando una visita cada
 * vez que el router pinta una pantalla. Como dirección va el patrón de la
 * ruta (/producto/:id), nunca la URL de verdad: así no le llegan ni ids ni
 * lo que se busca.
 *
 * Todo esto está en un archivo propio y no en index.html porque la CSP no
 * deja código en línea.
 */
import { decisionVigente, textoDecision } from '/compartido/analitica.js';
import { estaInstalada } from './avisos.js';

/** El ID de medición de la propiedad de GA4. Es público: se ve en la pestaña Red. */
const ID_MEDICION = 'G-YYJY0SYER6';

/** Solo mido en producción: en localhost el aviso sale, pero no cargo Google. */
const DOMINIO = 'stockpot.es';

/** Dónde guardo la decisión en el dispositivo. */
const CLAVE = 'vigia:analitica';

/** Si es true, Google está cargado y la persona ha dicho que sí. */
let midiendo = false;
/** Si ya he puesto el script de gtag.js (solo se pone una vez). */
let scriptPuesto = false;
/** La última pantalla pintada: si acepta estando en ella, también la cuento. */
let ultimaPantalla = null;

/**
 * La función que usa Google: no envía nada, solo apunta en dataLayer. Cuando
 * llega gtag.js, lee lo apuntado y lo envía. Tiene que ser una function y
 * meter "arguments" (no un array): gtag.js lo espera así.
 */
function gtag() {
  window.dataLayer.push(arguments);
}

/**
 * La decisión que vale hoy, o null si hay que preguntar (o si el navegador
 * no deja usar localStorage).
 * @returns {import('/compartido/analitica.js').Decision | null}
 */
export function decisionAnalitica() {
  try {
    return decisionVigente(localStorage.getItem(CLAVE), new Date());
  } catch {
    return null;
  }
}

/**
 * Guardo lo que ha contestado la persona (en el aviso o en /privacidad) y lo
 * aplico al momento.
 * @param {import('/compartido/analitica.js').Decision} decision
 */
export function guardarDecisionAnalitica(decision) {
  try {
    localStorage.setItem(CLAVE, textoDecision(decision, new Date()));
  } catch {
    // Sin localStorage vale para esta visita; la próxima vez se pregunta otra vez.
  }
  if (decision === 'aceptada') empezar();
  else parar();
}

/**
 * La llamo una vez al arrancar la app, antes del router: dejo todo denegado
 * por defecto y, si ya había dicho que sí, empiezo a medir.
 */
export function iniciarAnalitica() {
  window.dataLayer = window.dataLayer || [];
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });
  if (decisionAnalitica() === 'aceptada') empezar();
}

/** Cargo Google (si hace falta) y concedo solo la analítica: lo de publicidad sigue denegado. */
function empezar() {
  if (location.hostname !== DOMINIO || midiendo) return;
  midiendo = true;
  window[`ga-disable-${ID_MEDICION}`] = false;
  gtag('consent', 'update', { analytics_storage: 'granted' });

  if (!scriptPuesto) {
    scriptPuesto = true;
    gtag('js', new Date());
    gtag('set', { modo_app: estaInstalada() ? 'instalada' : 'navegador' });
    // send_page_view: false porque las visitas las mando yo en cada pantalla.
    gtag('config', ID_MEDICION, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${ID_MEDICION}`;
    document.head.append(script);
  }
  if (ultimaPantalla) mandarPantalla(ultimaPantalla);
}

/**
 * Ha cambiado a "no": deniego, apago gtag.js (la bandera ga-disable) y borro
 * sus cookies. El script ya cargado no se puede quitar, pero ya no envía nada.
 */
function parar() {
  if (!midiendo) return;
  midiendo = false;
  gtag('consent', 'update', { analytics_storage: 'denied' });
  window[`ga-disable-${ID_MEDICION}`] = true;
  for (const nombre of ['_ga', `_ga_${ID_MEDICION.slice(2)}`]) {
    document.cookie = `${nombre}=; Max-Age=0; Path=/; Domain=${DOMINIO}`;
  }
}

/**
 * El router me avisa de cada pantalla que pinta. Si la ruta tiene parámetros
 * (/receta/:id, /plan/:fecha), su título puede llevar el nombre de una
 * receta o una fecha: entonces uso el patrón también como título.
 * @param {string} patron El de la ruta: '/producto/:id'. '' si la pantalla no existe.
 * @param {string} titulo El de la vista: 'Inventario'.
 */
export function contarPantalla(patron, titulo) {
  const camino = patron || '/no-existe';
  ultimaPantalla = {
    page_location: location.origin + camino,
    page_title: camino.includes(':') ? camino : titulo,
  };
  if (midiendo) mandarPantalla(ultimaPantalla);
}

/**
 * Cuento que ha pasado algo (D-82): sign_up, login, ticket_escaneado,
 * mensaje_ayudante o receta_cocinada. Solo el nombre (y method en los de
 * la cuenta): nunca el texto, los productos ni la receta. modo_app ya va en
 * todos (lo puse con "set" al empezar).
 * @param {string} nombre
 * @param {Record<string, string>} [parametros]
 */
export function contarEvento(nombre, parametros = {}) {
  if (midiendo) gtag('event', nombre, parametros);
}

/**
 * Mando la visita. Con "set" la dirección y el título valen también para lo
 * que envía Google solo (user_engagement): si no, ahí iría la URL de verdad.
 * @param {{ page_location: string, page_title: string }} pantalla
 */
function mandarPantalla(pantalla) {
  gtag('set', pantalla);
  gtag('event', 'page_view', pantalla);
}
