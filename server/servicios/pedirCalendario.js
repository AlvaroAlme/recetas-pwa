/**
 * @file Pedir el archivo .ics de un calendario a Google (D-67), con las
 * defensas contra el SSRF (§9.8). El SSRF es usar MI servidor para pedir lo
 * que alguien quiera (una dirección interna de Render, otra web…): por eso
 * aquí NO se pide cualquier URL que llegue, sino solo:
 * - lo que pasa validarDireccionCalendario(): https, calendar.google.com,
 *   la ruta /calendar/ical/…/basic.ics y nada más;
 * - sin seguir redirecciones (redirect: 'manual'): si Google contestara
 *   "vete a otra dirección", no voy;
 * - como mucho 10 segundos y 2 MB: un calendario que no acaba no me deja
 *   colgado ni me llena la memoria.
 *
 * En desarrollo, y solo ahí, config puede dar un origen de pruebas
 * (CALENDARIO_PRUEBAS_ORIGEN=http://127.0.0.1:8765) para probar con un .ics
 * servido en mi propio equipo, sin tocar Google.
 *
 * Los errores llevan un código mío y NUNCA la dirección ni el mensaje de
 * fetch (que puede llevarla): así, aunque se escriban en el log, no sale.
 */
import { direccionPermitida } from '../validacion/hogar.js';

const TIEMPO_MAXIMO_MS = 10_000;
const BYTES_MAXIMOS = 2 * 1024 * 1024;

/**
 * @typedef {'NO_PERMITIDA' | 'SIN_RESPUESTA' | 'NO_ENCONTRADO' | 'DEMASIADO_GRANDE' | 'NO_ES_CALENDARIO'} MotivoCalendario
 */

/**
 * Un error con su motivo y sin nada de la dirección.
 * @param {MotivoCalendario} codigo
 */
export function errorCalendario(codigo) {
  return Object.assign(new Error(`Calendario: ${codigo}`), { codigo });
}

/**
 * Pide el .ics y devuelve su texto.
 * @param {string} direccion Ya validada por quien llama, pero lo vuelvo a mirar.
 * @param {{ origenPruebas?: string | null }} [opciones]
 * @returns {Promise<string>}
 * @throws {Error & { codigo: MotivoCalendario }}
 */
export async function pedirCalendario(direccion, { origenPruebas = null } = {}) {
  if (!direccionPermitida(direccion, origenPruebas)) throw errorCalendario('NO_PERMITIDA');

  let respuesta;
  try {
    respuesta = await fetch(direccion, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      headers: { accept: 'text/calendar' },
    });
  } catch {
    // Sin red, sin DNS o pasados los 10 s: no copio el error (puede llevar la dirección).
    throw errorCalendario('SIN_RESPUESTA');
  }

  // Google da 404 si la clave privada ya no vale (alguien la cambió en Google).
  if (respuesta.status === 404 || respuesta.status === 401 || respuesta.status === 403) throw errorCalendario('NO_ENCONTRADO');
  if (!respuesta.ok) throw errorCalendario('SIN_RESPUESTA'); // 5xx, y también las redirecciones (3xx)

  // Un 200 sin cuerpo (o un 204) no es un calendario.
  if (!respuesta.body) throw errorCalendario('NO_ES_CALENDARIO');

  // Leo a trozos y corto si pasa de 2 MB (aunque diga otra cosa en Content-Length).
  const trozos = [];
  let leidos = 0;
  const lector = respuesta.body.getReader();
  for (;;) {
    let trozo;
    try {
      trozo = await lector.read();
    } catch {
      throw errorCalendario('SIN_RESPUESTA');
    }
    if (trozo.done) break;
    leidos += trozo.value.length;
    if (leidos > BYTES_MAXIMOS) {
      await lector.cancel().catch(() => {});
      throw errorCalendario('DEMASIADO_GRANDE');
    }
    trozos.push(trozo.value);
  }
  const texto = Buffer.concat(trozos).toString('utf8');
  // Si la clave no vale, Google a veces da una página HTML de "Iniciar sesión" con un 200.
  if (!texto.trimStart().startsWith('BEGIN:VCALENDAR')) throw errorCalendario('NO_ES_CALENDARIO');
  return texto;
}
