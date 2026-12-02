/**
 * @file Validación de lo que llega a /api/hogar.
 */
import { validarFranjas, validarHora } from '../../compartido/horas.js';
import { validarCodigoInvitacion, validarDireccionCalendario, validarNombreCasa } from '../../compartido/validacion.js';
import { ErrorApi } from '../errores.js';

/**
 * El cuerpo de "unirse": { codigo, confirmarBorrado? }.
 * @param {unknown} cuerpo
 * @returns {{ codigo: string, confirmarBorrado: boolean }}
 * @throws {ErrorApi} 400 VALIDACION
 */
export function leerUnirse(cuerpo) {
  const resultado = validarCodigoInvitacion(cuerpo?.codigo);
  if (!resultado.ok) {
    throw new ErrorApi(400, 'VALIDACION', 'Revisa los campos marcados.', { campos: resultado.errores });
  }
  // Solo true de verdad confirma: "true", 1 o "sí" no cuentan.
  return { codigo: resultado.datos, confirmarBorrado: cuerpo.confirmarBorrado === true };
}
/** Las zonas horarias que conoce Node (lista IANA). La calculo una vez. */
const ZONAS = new Set([...Intl.supportedValuesOf('timeZone'), 'UTC']);

/** Las cuatro horas de comer (D-67): van siempre juntas. */
const CAMPOS_FRANJAS = ['comidaDesde', 'comidaHasta', 'cenaDesde', 'cenaHasta'];

/**
 * El cuerpo de PATCH /api/hogar: { nombre?, zonaHoraria?, horaAvisoPlan?,
 * comidaDesde?, comidaHasta?, cenaDesde?, cenaHasta? }, al menos uno. La
 * hora es la del aviso del plan, HH:MM (fase 7). Las horas de comer (fase
 * 20, D-67) van las cuatro o ninguna: así compruebo cada franja entera.
 * @param {unknown} cuerpo
 * @returns {{ nombre: string | null, zonaHoraria: string | null, horaAvisoPlan: string | null,
 *   franjas: { comidaDesde: string, comidaHasta: string, cenaDesde: string, cenaHasta: string } | null }} null = no cambia.
 * @throws {ErrorApi} 400 VALIDACION
 */
export function leerCambiosHogar(cuerpo) {
  /** @type {Record<string, string>} */
  const campos = {};
  let nombre = null;
  let zonaHoraria = null;
  let horaAvisoPlan = null;
  let franjas = null;

  if (CAMPOS_FRANJAS.some((campo) => cuerpo?.[campo] !== undefined)) {
    const resultado = validarFranjas(cuerpo);
    if (resultado.ok) franjas = resultado.datos;
    else Object.assign(campos, resultado.errores);
  }
  if (cuerpo?.nombre !== undefined) {
    const resultado = validarNombreCasa(cuerpo.nombre);
    if (resultado.ok) nombre = resultado.datos;
    else Object.assign(campos, resultado.errores);
  }
  if (cuerpo?.zonaHoraria !== undefined) {
    if (ZONAS.has(cuerpo.zonaHoraria)) zonaHoraria = cuerpo.zonaHoraria;
    else campos.zonaHoraria = 'Esa zona horaria no existe.';
  }
  if (cuerpo?.horaAvisoPlan !== undefined) {
    const resultado = validarHora(cuerpo.horaAvisoPlan);
    if (resultado.ok) horaAvisoPlan = resultado.datos;
    else Object.assign(campos, resultado.errores);
  }
  if (Object.keys(campos).length === 0 && nombre === null && zonaHoraria === null && horaAvisoPlan === null && franjas === null) {
    campos.general = 'No hay nada que cambiar.';
  }

  if (Object.keys(campos).length > 0) {
    throw new ErrorApi(400, 'VALIDACION', 'Revisa los campos marcados.', { campos });
  }
  return { nombre, zonaHoraria, horaAvisoPlan, franjas };
}

/**
 * ¿Puedo pedir esta dirección? La de Google siempre; la del origen de
 * pruebas, solo si me lo dan (config solo lo da en desarrollo, D-67).
 * @param {string} direccion
 * @param {string | null} origenPruebas
 */
export function direccionPermitida(direccion, origenPruebas) {
  if (validarDireccionCalendario(direccion).ok) return true;
  if (!origenPruebas) return false;
  try {
    const url = new URL(direccion);
    return url.origin === origenPruebas && url.pathname.endsWith('.ics') && url.search === '';
  } catch {
    return false;
  }
}

/**
 * El cuerpo de PUT /api/hogar/calendario: { direccion }, la iCal privada de
 * Google Calendar (D-67). Si no es de Google, 400 y ni la pido.
 * @param {unknown} cuerpo
 * @param {string | null} [origenPruebas] En desarrollo, un .ics de mi equipo también vale.
 * @returns {string}
 * @throws {ErrorApi} 400 VALIDACION
 */
export function leerDireccionCalendario(cuerpo, origenPruebas = null) {
  const texto = typeof cuerpo?.direccion === 'string' ? cuerpo.direccion.trim() : '';
  if (origenPruebas && direccionPermitida(texto, origenPruebas)) return texto;
  const resultado = validarDireccionCalendario(cuerpo?.direccion);
  if (!resultado.ok) throw new ErrorApi(400, 'VALIDACION', 'Revisa los campos marcados.', { campos: resultado.errores });
  return resultado.datos;
}

/**
 * El cuerpo de POST /api/hogar/calendario/sincronizar: { forzar? }. Solo
 * true de verdad fuerza ("Sincronizar ahora"); al abrir Semana no se manda.
 * @param {unknown} cuerpo
 * @returns {boolean}
 */
export function leerForzar(cuerpo) {
  return cuerpo?.forzar === true;
}
