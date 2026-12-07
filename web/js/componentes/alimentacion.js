/**
 * @file Lo que comparten las pantallas que miran mis preferencias
 * alimentarias (D-79): Productos de temporada (P-34) y el Recetario típico
 * (P-35). Lo que no encaja sale al final, marcado con su motivo, o no sale
 * si he pedido ocultarlo; arriba, una línea dice por qué y lleva a cambiarlas.
 */
import { textoDietas } from '/compartido/dietas.js';
import { el } from '../dom.js';
import { usuarioActual } from '../yo.js';

/**
 * @typedef {Object} Alimentacion
 * @property {import('/compartido/dietas.js').Dieta[]} dietas
 * @property {boolean} ocultar
 */

/** Sin preferencias: se ve todo, como antes de D-79. */
const NINGUNA = Object.freeze({ dietas: [], ocultar: false });

/**
 * Mis preferencias, de quién soy (yo.js, que las pide una vez). Si no las
 * puedo saber (sin red y sin copia), ninguna: mejor enseñarlo todo que nada.
 * @returns {Promise<Alimentacion>}
 */
export async function leerAlimentacion() {
  try {
    return (await usuarioActual()).alimentacion ?? NINGUNA;
  } catch {
    return NINGUNA;
  }
}

/**
 * Lo que no encaja, al final (lo demás no cambia de orden), o fuera si he
 * pedido ocultarlo.
 * @template T
 * @param {T[]} cosas
 * @param {(cosa: T) => import('/compartido/dietas.js').Lleva[]} choquesDe Lo que choca de cada una (choques()).
 * @param {boolean} ocultar
 * @returns {{ lista: { cosa: T, choques: import('/compartido/dietas.js').Lleva[] }[], fuera: number }}
 *   fuera: cuántas no encajan (salgan o no).
 */
export function ordenarPorAlimentacion(cosas, choquesDe, ocultar) {
  const todas = cosas.map((cosa) => ({ cosa, choques: choquesDe(cosa) }));
  const encajan = todas.filter(({ choques }) => choques.length === 0);
  const noEncajan = todas.filter(({ choques }) => choques.length > 0);
  return { lista: ocultar ? encajan : [...encajan, ...noEncajan], fuera: noEncajan.length };
}

/**
 * La línea de arriba: "Según tu alimentación (vegana), se ocultan 3.
 * Cambiar". Con sin gluten o sin lactosa, recuerda mirar la etiqueta: la
 * tabla de dietas.js no sabe qué marca compras.
 * @param {Alimentacion} alimentacion
 * @param {number} fuera Cuántas no encajan.
 * @returns {HTMLElement | null} null si no tengo preferencias.
 */
export function crearNotaAlimentacion({ dietas, ocultar }, fuera) {
  if (dietas.length === 0) return null;
  let texto = `Según tu alimentación (${textoDietas(dietas)})`;
  if (fuera === 0) texto += ', todo encaja.';
  else if (ocultar) texto += fuera === 1 ? ', se oculta 1.' : `, se ocultan ${fuera}.`;
  else texto += ', lo que no encaja sale al final.';
  if (dietas.includes('sin_gluten') || dietas.includes('sin_lactosa')) texto += ' Mira siempre la etiqueta.';
  return el(
    'p',
    { class: 'nota-alimentacion tono--tenue' },
    `${texto} `,
    // El lector oye a dónde lleva, y empieza por lo que se ve ("Cambiar").
    el('a', { href: '/perfil/alimentacion', 'aria-label': 'Cambiar tu alimentación' }, 'Cambiar')
  );
}
