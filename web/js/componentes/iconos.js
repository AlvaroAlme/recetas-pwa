/**
 * @file Los iconos de la cabecera (D-55): SVG propios en línea, como el de
 * información de los campos (D-30). Toman el color del texto (currentColor).
 * En la cabecera van SOLOS, sin texto: por eso el botón que los lleva tiene
 * un aria-label, que es lo que lee VoiceOver ("Atrás, enlace").
 */
import { elSvg } from './ui/index.js';

/** Los trazos de cada icono, en una cuadrícula de 24 × 24. */
const TRAZOS = {
  // Una flecha "<", como la de iOS.
  atras: ['M15 5l-7 7 7 7'],
  // La flecha al revés, ">": lleva a otra pantalla (la del botón de Perfil).
  adelante: ['M9 5l7 7-7 7'],
  // Hacia abajo, "⌄": sigue bajando (las tarjetas de la landing, D-74).
  abajo: ['M5 9l7 7 7-7'],
  // Hacia arriba, "⌃": volver a lo de antes (la landing, D-74).
  arriba: ['M5 15l7-7 7 7'],
  // Un bocadillo con un "+": empezar otra conversación.
  nuevaConversacion: ['M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z', 'M12 9v6M9 12h6'],
  // Un lápiz.
  editar: ['M4 20h4L19 9l-4-4L4 16v4z', 'M13.5 6.5l4 4'],
  // Un embudo: filtrar una lista (el Inventario por ubicación, D-61).
  filtrar: ['M4 5h16l-6 7.5V18l-4 2v-7.5z'],
  // Menos y más: cambiar las raciones de una receta (D-61).
  menos: ['M5 12h14'],
  mas: ['M12 5v14M5 12h14'],
  // Una estrella: receta favorita de la casa (D-63). Rellena con CSS cuando lo es.
  estrella: ['M12 3.5l2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.95 6.75 19.7l1-5.85L3.5 9.7l5.9-.9z'],
  // Dos flechas, arriba y abajo: ordenar una lista (Recetas, D-63).
  // Una lupa (D-79): el buscador del Inventario.
  buscar: ['M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z', 'M15.5 15.5L20 20'],
  // Una cruz: cerrar el buscador.
  cerrar: ['M6 6l12 12M18 6L6 18'],
  ordenar: ['M7 4v16M3.5 16.5L7 20l3.5-3.5', 'M17 20V4M13.5 7.5L17 4l3.5 3.5'],
};

/**
 * Dibujo un icono. El lector de pantallas lo salta (aria-hidden): el nombre
 * lo pone el botón o el enlace que lo lleva.
 * @param {keyof typeof TRAZOS} nombre
 * @returns {SVGElement}
 */
export function crearIcono(nombre) {
  return elSvg(
    'svg',
    {
      class: 'icono',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    ...TRAZOS[nombre].map((d) => elSvg('path', { d }))
  );
}
