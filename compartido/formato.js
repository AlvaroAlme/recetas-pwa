/**
 * @file Cómo se muestran las cantidades en pantalla, compartido por el
 * navegador y el servidor. Igual que formatearCantidad() de la app Expo.
 */

/** @typedef {import('./constantes.js').Unidad} Unidad */
    import { diasHasta, isoATexto } from './fechas.js';
import { DIAS_USAR_PRONTO, ETIQUETAS_DIFICULTAD } from './constantes.js';

/**
 * Cantidad lista para enseñar, en formato español y con su unidad:
 * 1.5 kg -> "1,5 kg", 2 unidades -> "2 ud.", 0.333 l -> "0,33 l".
 *
 * Redondeo a 2 decimales solo para mostrarla: en la base de datos se guarda
 * tal cual (con hasta 3 decimales).
 *
 * @param {number} cantidad Un número de verdad. Lo que llega de la base de
 *   datos como texto ('1.500') hay que pasarlo antes por Number().
 * @param {Unidad} unidad
 * @returns {string}
 */
export function formatearCantidad(cantidad, unidad) {
  const numero = String(Math.round(cantidad * 100) / 100).replace('.', ',');
  return unidad === 'unidades' ? `${numero} ud.` : `${numero} ${unidad}`;
}

/**
 * El tiempo de una receta para enseñarlo (D-63): 45 -> "45 min",
 * 60 -> "1 h", 90 -> "1 h 30 min".
 * @param {number} minutos Entero de 1 a 600.
 * @returns {string}
 */
export function textoMinutos(minutos) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

/**
 * El tiempo y la dificultad de una receta, lo que tenga, para unirlos con
 * " · " (D-63): ['40 min', 'Fácil'], ['Media'] o [].
 * @param {{ minutos?: number | null, dificultad?: import('./constantes.js').Dificultad | null }} receta
 * @returns {string[]}
 */
export function partesReceta({ minutos = null, dificultad = null }) {
  const partes = [];
  if (minutos) partes.push(textoMinutos(minutos));
  if (dificultad) partes.push(ETIQUETAS_DIFICULTAD[dificultad]);
  return partes;
}

/**
 * Texto y tono del aviso de caducidad, como avisoCaducidad() de la app Expo:
 * rojo si caduca hoy o ya caducó, naranja de 1 a 3 días (DIAS_USAR_PRONTO,
 * el mismo corte que "Usar pronto") y tenue el resto.
 * Siempre con texto, nunca solo el color (DISENO_UI §1, principio 4).
 * @param {string} fechaIso AAAA-MM-DD
 * @returns {{ texto: string, tono: 'peligro' | 'aviso' | 'tenue' }}
 */
export function avisoCaducidad(fechaIso) {
  const dias = diasHasta(fechaIso);
  if (dias < 0) return { texto: `Caducado (${isoATexto(fechaIso)})`, tono: 'peligro' };
  if (dias === 0) return { texto: 'Caduca hoy', tono: 'peligro' };
  if (dias === 1) return { texto: 'Caduca mañana', tono: 'aviso' };
  if (dias <= DIAS_USAR_PRONTO) return { texto: `Caduca en ${dias} días`, tono: 'aviso' };
  return { texto: `Caduca el ${isoATexto(fechaIso)}`, tono: 'tenue' };
}