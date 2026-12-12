/**
 * @file La decisión sobre las estadísticas de uso (D-82): si la persona ha
 * dicho que sí o que no a Google Analytics, y si eso todavía vale.
 *
 * La guardo en el dispositivo (localStorage) como texto JSON con su fecha. A
 * los 24 meses deja de valer y vuelvo a preguntar (lo que recomienda la
 * AEPD). Lo pongo en compartido/ (aunque solo lo usa el navegador) para poder
 * probarlo con node:test, como fondoAvatar.js.
 */

/** Cuántos meses vale una decisión antes de volver a preguntar. */
export const MESES_DECISION = 24;

/**
 * @typedef {'aceptada' | 'rechazada'} Decision
 */

/**
 * Preparo el texto que guardo en localStorage.
 * @param {Decision} decision
 * @param {Date} ahora
 * @returns {string} '{"decision":"aceptada","fecha":"2026-12-12T…"}'
 */
export function textoDecision(decision, ahora) {
  return JSON.stringify({ decision, fecha: ahora.toISOString() });
}

/**
 * Leo lo guardado y digo qué decisión vale hoy.
 * @param {string | null} guardado Lo que devuelve localStorage.getItem (null si no hay nada).
 * @param {Date} ahora
 * @returns {Decision | null} null si no hay, está roto o ya ha caducado: hay que preguntar.
 */
export function decisionVigente(guardado, ahora) {
  let datos;
  try {
    datos = JSON.parse(guardado);
  } catch {
    return null; // alguien lo ha tocado a mano
  }
  if (datos?.decision !== 'aceptada' && datos?.decision !== 'rechazada') return null;

  const caduca = new Date(datos.fecha);
  if (Number.isNaN(caduca.getTime())) return null;
  caduca.setMonth(caduca.getMonth() + MESES_DECISION);
  return ahora < caduca ? datos.decision : null;
}
