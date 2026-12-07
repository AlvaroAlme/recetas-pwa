/**
 * @file TarjetaFoto (fase 19, D-66): una tarjeta entera que es un enlace,
 * con una foto de temporada arriba (2:1) y el texto DEBAJO, nunca encima:
 * así no hace falta oscurecer la foto para que se lea, en claro y en
 * oscuro. La usan Inicio (P-32), Temporada (P-33) y el Recetario típico
 * (P-35).
 *
 * La foto es decorativa (alt=""): el título ya dice adónde lleva. Mientras
 * carga, o si no hay (sin red y sin copia), se ve el fondo de su marco.
 */
import { el } from '../dom.js';

/**
 * Las dos medidas de cada foto (las hace herramientas/fotos.js).
 * @param {string} clave La del momento, la receta o el banner.
 */
export function srcsetFoto(clave) {
  return `/img/temporada/${clave}-600.webp 600w, /img/temporada/${clave}-1200.webp 1200w`;
}

/**
 * Solo la foto, en su marco 2:1. El navegador elige con srcset y sizes: en
 * el móvil la foto ocupa todo el ancho (100vw) y, desde 64em, como mucho
 * los 800 px de --ancho-maximo. En un iPhone (pantalla x3), la de 1200.
 * @param {{ clave: string, perezosa?: boolean }} opciones perezosa: no la
 *   pido hasta que esté cerca de verse (las de las recetas, más abajo).
 * @returns {HTMLElement}
 */
export function crearFoto({ clave, perezosa = false }) {
  const imagen = el('img', {
    class: 'foto-temporada__imagen',
    src: `/img/temporada/${clave}-600.webp`,
    srcset: srcsetFoto(clave),
    sizes: '(min-width: 64em) 800px, 100vw',
    alt: '',
    width: '600',
    height: '300',
    loading: perezosa ? 'lazy' : 'eager',
    decoding: 'async',
    // Sin red y sin copia: quito la imagen rota y se queda el fondo del marco.
    onerror: () => imagen.remove(),
  });
  return el('div', { class: 'foto-temporada' }, imagen);
}

/**
 * @param {{
 *   href: string,
 *   clave: string,
 *   titulo: string,
 *   subtitulo?: string,
 *   nivel?: 'h2' | 'h3',
 *   perezosa?: boolean,
 *   nota?: string,
 *   onclick?: (evento: MouseEvent) => void
 * }} opciones nivel: el título es un encabezado para que el lector pueda
 *   saltar de tarjeta en tarjeta. nota: por qué no encaja con mi
 *   alimentación ("Lleva huevo", D-79); con ella, la foto sale atenuada.
 * @returns {HTMLAnchorElement}
 */
export function crearTarjetaFoto({ href, clave, titulo, subtitulo, nivel = 'h2', perezosa = false, nota, onclick }) {
  return el(
    'a',
    { class: nota ? 'tarjeta-foto tarjeta-foto--no-encaja' : 'tarjeta-foto', href, onclick },
    crearFoto({ clave, perezosa }),
    el(
      'span',
      { class: 'tarjeta-foto__textos' },
      el(nivel, { class: 'tarjeta-foto__titulo' }, titulo),
      subtitulo && el('span', { class: 'tarjeta-foto__subtitulo' }, subtitulo),
      nota && el('span', { class: 'tarjeta-foto__nota' }, nota)
    )
  );
}
