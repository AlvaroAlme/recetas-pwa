/**
 * @file La tarjeta de las pantallas de acceso (D-79): Entrar, Crear cuenta,
 * Recuperar contraseña y Contraseña nueva. El formulario va en una tarjeta
 * al estilo retro (borde, sombra dura) y, en Entrar y Crear cuenta, el gorro
 * asoma por detrás, por la esquina de arriba a la izquierda, con las manos
 * apoyadas en el borde. El dibujo es solo adorno (alt vacío): el título ya
 * dice dónde estás.
 */
import { el } from '../dom.js';

/**
 * @param {{
 *   titulo?: string,
 *   lema?: string,
 *   gorro?: boolean,
 *   contenido: (Node | string | null | undefined | false)[]
 * }} opciones titulo: el h2 de dentro ("¡Hola otra vez!"); lema: la frase de debajo.
 * @returns {HTMLElement}
 */
export function crearTarjetaAcceso({ titulo, lema, gorro = false, contenido }) {
  return el(
    'div',
    { class: gorro ? 'acceso__marco acceso__marco--gorro' : 'acceso__marco' },
    // width y height: el navegador guarda su sitio antes de que llegue la imagen (sin saltos).
    gorro && el('img', { class: 'acceso__gorro', src: '/img/personajes/gorro-asoma.webp', alt: '', width: 480, height: 475, decoding: 'async' }),
    el(
      'div',
      { class: 'acceso__tarjeta' },
      titulo && el('h2', { class: 'acceso__titulo' }, titulo),
      lema && el('p', { class: 'acceso__lema' }, lema),
      ...contenido
    )
  );
}
