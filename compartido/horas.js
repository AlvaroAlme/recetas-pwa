/**
 * @file Horas del día (HH:MM), compartidas por el navegador y el servidor:
 * la hora del aviso del plan (fase 7). Como validarHora() de lib/ajustes.ts
 * en la app Expo.
 */

/** "21:00", "9:30" no (siempre dos cifras, como da el <input type="time">). */
const FORMATO_HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Comprueba una hora HH:MM. El <input type="time"> ya la da así, pero una
 * petición se puede fabricar sin pasar por él.
 * @param {unknown} texto
 * @returns {{ ok: true, datos: string } | { ok: false, errores: { horaAvisoPlan: string } }}
 */
export function validarHora(texto) {
  if (typeof texto === 'string' && FORMATO_HORA.test(texto)) return { ok: true, datos: texto };
  return { ok: false, errores: { horaAvisoPlan: 'Escribe la hora como HH:MM, por ejemplo 21:00.' } };
}

/** Los cuatro campos de las horas de comer (D-67), en el orden del formulario. */
const CAMPOS_FRANJAS = /** @type {const} */ (['comidaDesde', 'comidaHasta', 'cenaDesde', 'cenaHasta']);

/**
 * Las franjas de la comida y la cena de la casa (fase 20, D-67): cuatro
 * horas HH:MM, y en cada franja "desde" antes que "hasta" (no cruzan la
 * medianoche). Como HH:MM con dos cifras se ordena igual como texto que
 * como hora, comparo los textos.
 * @param {unknown} entrada { comidaDesde, comidaHasta, cenaDesde, cenaHasta }
 * @returns {{ ok: true, datos: { comidaDesde: string, comidaHasta: string, cenaDesde: string, cenaHasta: string } }
 *   | { ok: false, errores: Record<string, string> }}
 */
export function validarFranjas(entrada) {
  /** @type {Record<string, string>} */
  const errores = {};
  for (const campo of CAMPOS_FRANJAS) {
    if (!validarHora(entrada?.[campo]).ok) errores[campo] = 'Escribe la hora como HH:MM, por ejemplo 13:30.';
  }
  if (Object.keys(errores).length > 0) return { ok: false, errores };

  const { comidaDesde, comidaHasta, cenaDesde, cenaHasta } = entrada;
  if (comidaDesde >= comidaHasta) errores.comidaHasta = 'Tiene que ser después de la hora de empezar.';
  if (cenaDesde >= cenaHasta) errores.cenaHasta = 'Tiene que ser después de la hora de empezar.';
  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, datos: { comidaDesde, comidaHasta, cenaDesde, cenaHasta } };
}
