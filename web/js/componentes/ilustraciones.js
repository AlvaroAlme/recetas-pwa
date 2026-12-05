/**
 * @file Los dibujos de la landing (D-71), de web/img/landing/.
 *
 * No los pongo en un <img>: dentro de un <img> el SVG es una imagen cerrada,
 * mi CSS no llega a sus líneas y no podría ni dibujarlas poco a poco
 * (stroke-dashoffset) ni cambiar sus colores en oscuro. Así que leo el
 * archivo y meto el <svg> DENTRO de la página, como hago con el avatar.
 *
 * Sin innerHTML (SEC-07): el texto lo lee DOMParser como un documento SVG
 * aparte y document.importNode() me da una copia que ya es de mi página.
 * Los archivos son míos, del mismo servidor, y la CSP no deja ejecutar
 * nada que viniera dentro.
 */
import { el } from '../dom.js';
import { logError } from '../log.js';

const CARPETA = '/img/landing/';
const SVG = 'http://www.w3.org/2000/svg';

/**
 * Los dibujos que ya he pedido, por nombre: "Ábrela" sale en los pasos de
 * iPhone y en los de Android, y solo lo pido una vez.
 * @type {Map<string, Promise<SVGSVGElement>>}
 */
const pedidos = new Map();

/**
 * Pido un dibujo y lo leo como SVG. Si falla, lo olvido para poder pedirlo
 * otra vez (por ejemplo, al volver la red).
 * @param {string} nombre 'instalar-compartir', 'instalar-abrir'… (sin .svg)
 * @returns {Promise<SVGSVGElement>}
 */
function leerDibujo(nombre) {
  if (!pedidos.has(nombre)) {
    const pedido = fetch(`${CARPETA}${nombre}.svg`)
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error(`No he podido traer el dibujo ${nombre} (${respuesta.status})`);
        return respuesta.text();
      })
      .then((texto) => {
        const documento = new DOMParser().parseFromString(texto, 'image/svg+xml');
        const raiz = documento.documentElement;
        // Si el archivo está roto, DOMParser no lanza un error: devuelve un
        // documento con <parsererror>. Lo compruebo yo.
        if (raiz.namespaceURI !== SVG || documento.querySelector('parsererror')) {
          throw new Error(`El dibujo ${nombre} no es un SVG válido`);
        }
        return raiz;
      });
    pedido.catch(() => pedidos.delete(nombre));
    pedidos.set(nombre, pedido);
  }
  return pedidos.get(nombre);
}

/**
 * Mido cada línea del trazo para poder dibujarla poco a poco.
 *
 * Antes lo hacía con pathLength="1" en el SVG (así cada línea "mide 1" y el
 * CSS animaba de 1 a 0), pero Safari no lo respeta siempre (en <rect>,
 * <circle> y <ellipse>, sobre todo): el guion se quedaba en 1 px, las puntas
 * redondas lo tapaban y en el iPhone la línea salía ya entera. Así que mido
 * de verdad con getTotalLength(), que da lo mismo en todos los navegadores, y
 * le paso el largo al CSS con dos variables:
 * - --largo: el guion y el hueco del dibujo de rayas, 6 px más que la línea
 *   para que no asome el guion siguiente;
 * - --inicio: dónde empieza (el guion, 3 px más allá del principio, para que
 *   tampoco asome su punta redonda).
 * Si una línea mide 0 (un dibujo con display: none, en Safari), no marco
 * nada y lo intento la próxima vez; mientras, el CSS la enseña entera.
 * @param {Element} hueco
 */
function medirTrazo(hueco) {
  const svg = hueco.querySelector(':scope > svg');
  if (!svg || svg.classList.contains('medida')) return;
  const lineas = [...svg.querySelectorAll('.trazo > *')];
  const largos = lineas.map((linea) => linea.getTotalLength());
  if (largos.some((largo) => !(largo > 0))) return;
  lineas.forEach((linea, i) => {
    const guion = largos[i] + 6;
    // Sin pathLength: si no, Chrome leería mis píxeles como "partes de 1".
    linea.removeAttribute('pathLength');
    linea.style.setProperty('--largo', `${guion}px`);
    linea.style.setProperty('--inicio', `${guion + 3}px`);
  });
  svg.classList.add('medida');
}

/**
 * Lo que hace la landing cuando un dibujo (o un iPhone) entra en pantalla:
 * primero mido el trazo y luego pongo "visto", que es lo que arranca la
 * animación en el CSS. Puedo llamarla varias veces (el iPhone fijo del
 * ordenador lo hace en cada paso): lo medido no se vuelve a medir.
 * @param {Element} nodo
 */
export function marcarVisto(nodo) {
  medirTrazo(nodo);
  nodo.classList.add('visto');
}

/**
 * Un hueco con el dibujo dentro. Devuelvo el hueco al momento y el dibujo
 * entra cuando llega: así la pantalla no espera a los dibujos para pintarse.
 * Es decorativo (aria-hidden): lo que cuenta ya lo dice el texto de al lado.
 * @param {string} nombre 'instalar-compartir', 'instalar-abrir'… (sin .svg)
 * @param {string} [clase] Para colocarlo desde el CSS de la landing.
 * @returns {HTMLDivElement}
 */
export function crearIlustracion(nombre, clase) {
  const hueco = el('div', { class: ['ilustracion-hueco', clase].filter(Boolean).join(' '), 'aria-hidden': 'true' });
  leerDibujo(nombre).then(
    (raiz) => {
      // Una copia para cada hueco: un mismo nodo no puede estar en dos sitios.
      const svg = document.importNode(raiz, true);
      // Que el tabulador no se pare en el dibujo (algunos navegadores lo hacían).
      svg.setAttribute('focusable', 'false');
      hueco.append(svg);
      // Si el hueco ya entró en pantalla antes de que llegara el dibujo, lo
      // mido ahora (en la misma tarea: no da tiempo a pintarse sin medir).
      if (hueco.classList.contains('visto')) medirTrazo(hueco);
    },
    (error) => logError('No se ha podido poner un dibujo de la landing', error)
  );
  return hueco;
}
