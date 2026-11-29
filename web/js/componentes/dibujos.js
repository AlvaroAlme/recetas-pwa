/**
 * @file Los dibujos de cada categoría de producto, y el del tupper (D-65).
 * Trazos propios en una cuadrícula de 24 × 24, como los iconos de la
 * cabecera (D-55), dentro de un círculo de 44 px. Los aprobó el autor en una
 * muestra (2026-11-28); sus trazos están también en DISENO_UI.
 *
 * Son DECORATIVOS: aria-hidden. La fila o el título que los lleva ya dice
 * qué es ("Espinacas", "Verduras").
 */
import { elSvg } from './ui/index.js';
import { el } from '../dom.js';

/**
 * @typedef {import('/compartido/constantes.js').Categoria | 'tupper'} TipoDibujo
 * @type {Readonly<Record<TipoDibujo, readonly string[]>>}
 */
const TRAZOS = Object.freeze({
  // Una zanahoria.
  verduras: [
    'M16.5 7.5a2.6 2.6 0 0 1 0 3.7L7 20.5 3.5 17l9.3-9.5a2.6 2.6 0 0 1 3.7 0z',
    'M16 8l3-3M16.5 5.5l1-2.5M18.5 7.5l2.5-1',
    'M9 15l1.5 1.5M11.5 12.5l1.5 1.5',
  ],
  // Una manzana.
  fruta: [
    'M12 7.5c-1.5-1-5-1.5-6.5 1.5S5 16 7 18.5s3.5 2 5 1c1.5 1 3 1.5 5-1s3-7.5 1.5-10.5S13.5 6.5 12 7.5z',
    'M12 7.5c0-2 .5-3.5 2-4.5',
    'M12.5 5.5c1.5-.6 3-.2 3.6.8',
  ],
  // Un filete con su hueso.
  carne: ['M5 9.5C5 6 8.5 4 12.5 4S20 6 20 10s-3 5-5 6.5-3 3.5-6 3.5-4-2-4-5.5z', 'M9.5 11a2 2 0 1 0 4 0a2 2 0 1 0-4 0'],
  // Un pez.
  pescado: ['M3 12c3-4.5 8-6 12-3l4-3v12l-4-3c-4 3-9 1.5-12-3z', 'M8 11.2h.01'],
  // Un brik de leche.
  lacteos: ['M8.5 3h7v3l2.5 3.5V21H6V9.5L8.5 6z', 'M6 9.5h12', 'M8.5 6h7', 'M9.5 14h5'],
  // Un huevo.
  huevos: ['M12 3c3.5 0 6 5.5 6 9.5a6 6 0 0 1-12 0C6 8.5 8.5 3 12 3z'],
  // Tres granos.
  legumbres: [
    'M5 9a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
    'M13.5 8a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
    'M9 16a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  ],
  // Un cuenco con palillos.
  pasta_arroz: ['M4 12h16a8 8 0 0 1-16 0z', 'M6.5 12c1-2.5 3-3.8 5.5-3.8s4.5 1.3 5.5 3.8', 'M14 3.5l6 6M12 4.5l6.5 5.5'],
  // Un tarro.
  despensa: ['M8 3.5h8v3H8z', 'M7 6.5h10a1 1 0 0 1 1 1V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7.5a1 1 0 0 1 1-1z', 'M6 11h12v5H6'],
  // Una bolsa.
  otros: ['M5 8h14l-1 12.5H6z', 'M9 8a3 3 0 0 1 6 0'],
  // Un tupper con su tapa (los tuppers no tienen categoría).
  tupper: ['M4.5 10.5h15V18a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z', 'M3 7.5h18v3H3z', 'M9.5 7.5V6h5v1.5'],
});

/**
 * El círculo con el dibujo de una categoría (o del tupper).
 * @param {TipoDibujo} tipo Si no lo conozco, el de "otros".
 * @returns {HTMLSpanElement}
 */
export function crearDibujo(tipo) {
  const trazos = TRAZOS[tipo] ?? TRAZOS.otros;
  return el(
    'span',
    { class: 'dibujo', 'aria-hidden': 'true' },
    elSvg(
      'svg',
      {
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        focusable: 'false',
      },
      ...trazos.map((d) => elSvg('path', { d }))
    )
  );
}
