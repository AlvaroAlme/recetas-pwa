/**
 * @file El calendario de cada casa (fase 20, D-67): conectarlo, quitarlo y
 * sincronizarlo con el cuadrante. Tablas `calendarios_hogar` y `cuadrante`
 * (`evento_uid`).
 *
 * Las tres reglas de D-67 que manda todo lo de aquí:
 * 1. La dirección va cifrada (cifrado.js) y nunca sale de este archivo:
 *    ni en lo que devuelvo, ni en los errores, ni en el log.
 * 2. Lo importado nunca pisa lo que ya hay: se inserta con ON CONFLICT DO
 *    NOTHING (si el hueco tiene fila, no entra).
 * 3. Lo que la persona toca deja de ser importado (evento_uid = NULL, en
 *    plan.js) y ya no lo cambio nunca: al sincronizar solo muevo o quito
 *    las filas que siguen teniendo evento_uid.
 */
import { MINUTOS_ENTRE_SINCRONIZACIONES, SEMANAS_CALENDARIO } from '../../compartido/constantes.js';
import { sumarDias } from '../../compartido/fechas.js';
import { pool } from '../bd/pool.js';
import { conTransaccion } from '../bd/transaccion.js';
import { cifrar, descifrar } from '../cifrado.js';
import { config } from '../config.js';
import { citasEnFranjas } from './leerCalendario.js';
import { pedirCalendario } from './pedirCalendario.js';

/**
 * @typedef {Object} EstadoCalendario Lo que ve la persona: NUNCA la dirección.
 * @property {boolean} conectado
 * @property {string | null} sincronizadoEn ISO, la última vez que fue bien.
 * @property {string | null} error El motivo de la última vez, si falló ('SIN_RESPUESTA'…).
 *
 * @typedef {{ nuevas: number, cambiadas: number, quitadas: number }} Cambios
 */

/** Lo que ata cada dirección cifrada a su casa (datos adicionales de GCM). */
const contexto = (hogarId) => `calendario:${hogarId}`;

/**
 * El estado del calendario de la casa.
 * @param {number} hogarId
 * @returns {Promise<EstadoCalendario>}
 */
export async function estadoCalendario(hogarId) {
  const { rows } = await pool.query('SELECT sincronizado_en, error FROM calendarios_hogar WHERE hogar_id = $1', [hogarId]);
  if (rows.length === 0) return { conectado: false, sincronizadoEn: null, error: null };
  return { conectado: true, sincronizadoEn: rows[0].sincronizado_en?.toISOString() ?? null, error: rows[0].error };
}

/**
 * Lo que necesito de la casa para leer su calendario: hoy, la ventana de 8
 * semanas, su zona y sus franjas.
 * @param {import('pg').Pool | import('pg').PoolClient} cliente
 * @param {number} hogarId
 */
async function datosDeCasa(cliente, hogarId) {
  const { rows } = await cliente.query(
    `SELECT (now() AT TIME ZONE zona_horaria)::date::text AS hoy, zona_horaria,
            to_char(comida_desde, 'HH24:MI') AS comida_desde, to_char(comida_hasta, 'HH24:MI') AS comida_hasta,
            to_char(cena_desde, 'HH24:MI') AS cena_desde, to_char(cena_hasta, 'HH24:MI') AS cena_hasta
       FROM hogares WHERE id = $1`,
    [hogarId]
  );
  const fila = rows[0];
  return {
    desde: fila.hoy,
    hasta: sumarDias(fila.hoy, SEMANAS_CALENDARIO * 7),
    zona: fila.zona_horaria,
    franjas: { comida: [fila.comida_desde, fila.comida_hasta], cena: [fila.cena_desde, fila.cena_hasta] },
  };
}

/**
 * Pide el calendario y saca sus citas. Una sola función para conectar y para
 * sincronizar: así las dos fallan igual.
 * @param {string} direccion
 * @param {Awaited<ReturnType<typeof datosDeCasa>>} casa
 */
async function leerCitas(direccion, casa) {
  const ics = await pedirCalendario(direccion, { origenPruebas: config.origenCalendarioPruebas });
  return citasEnFranjas(ics, casa);
}

/**
 * Pongo las citas en el cuadrante, dentro de una transacción:
 * - lo importado de la ventana que ya no está (o se movió de hueco) se quita;
 * - lo importado que sigue pero con otro título u otra vez, se cambia;
 * - lo nuevo entra solo en los huecos sin fila (ON CONFLICT DO NOTHING).
 * Lo de antes de hoy no lo toco: ya es lo que se comió.
 * @param {import('pg').PoolClient} cliente
 * @param {number} hogarId
 * @param {import('./leerCalendario.js').Cita[]} citas
 * @param {{ desde: string, hasta: string }} ventana
 * @returns {Promise<Cambios>}
 */
async function aplicar(cliente, hogarId, citas, { desde, hasta }) {
  const porHueco = new Map(citas.map((cita) => [`${cita.fecha}|${cita.tipo}`, cita]));
  const cambios = { nuevas: 0, cambiadas: 0, quitadas: 0 };

  // FOR UPDATE: si dos sincronizaciones coincidieran, la segunda espera aquí.
  const { rows: importadas } = await cliente.query(
    `SELECT fecha::text AS fecha, tipo_comida, evento_uid, texto_libre
       FROM cuadrante
      WHERE hogar_id = $1 AND evento_uid IS NOT NULL AND fecha >= $2 AND fecha < $3
      FOR UPDATE`,
    [hogarId, desde, hasta]
  );
  for (const fila of importadas) {
    const clave = `${fila.fecha}|${fila.tipo_comida}`;
    const cita = porHueco.get(clave);
    porHueco.delete(clave);
    if (!cita) {
      await cliente.query('DELETE FROM cuadrante WHERE hogar_id = $1 AND fecha = $2 AND tipo_comida = $3', [hogarId, fila.fecha, fila.tipo_comida]);
      cambios.quitadas += 1;
    } else if (cita.uid !== fila.evento_uid || cita.titulo !== fila.texto_libre) {
      await cliente.query(
        'UPDATE cuadrante SET texto_libre = $4, evento_uid = $5 WHERE hogar_id = $1 AND fecha = $2 AND tipo_comida = $3',
        [hogarId, fila.fecha, fila.tipo_comida, cita.titulo, cita.uid]
      );
      cambios.cambiadas += 1;
    }
  }

  // Las que quedan son huecos sin nada importado: entran si están libres.
  for (const cita of porHueco.values()) {
    const { rowCount } = await cliente.query(
      `INSERT INTO cuadrante (hogar_id, fecha, tipo_comida, texto_libre, fuera_de_casa, evento_uid)
       VALUES ($1, $2, $3, $4, true, $5)
       ON CONFLICT (hogar_id, fecha, tipo_comida) DO NOTHING`,
      [hogarId, cita.fecha, cita.tipo, cita.titulo, cita.uid]
    );
    cambios.nuevas += rowCount;
  }
  return cambios;
}

/**
 * Conecto un calendario: lo leo una vez (si falla, no se guarda nada),
 * guardo la dirección cifrada y pongo sus citas en el cuadrante.
 * @param {number} hogarId
 * @param {string} direccion Ya validada (validarDireccionCalendario).
 * @returns {Promise<{ estado: EstadoCalendario, citas: number, cambios: Cambios }>}
 * @throws {Error & { codigo: string }} Si no se puede leer: el motivo, sin la dirección.
 */
export async function conectar(hogarId, direccion) {
  const casa = await datosDeCasa(pool, hogarId);
  const citas = await leerCitas(direccion, casa);
  const cifrada = cifrar(direccion, config.claveCalendario, contexto(hogarId));
  const cambios = await conTransaccion(async (cliente) => {
    // Si ya había uno, lo cambio por este (cambiar de calendario es pegar otro).
    await cliente.query(
      `INSERT INTO calendarios_hogar (hogar_id, direccion_cifrada, sincronizado_en, intentado_en, error)
       VALUES ($1, $2, now(), now(), NULL)
       ON CONFLICT (hogar_id) DO UPDATE
         SET direccion_cifrada = EXCLUDED.direccion_cifrada, sincronizado_en = now(), intentado_en = now(), error = NULL`,
      [hogarId, cifrada]
    );
    return aplicar(cliente, hogarId, citas, casa);
  });
  return { estado: await estadoCalendario(hogarId), citas: citas.length, cambios };
}

/**
 * Quito el calendario: borro la dirección y, de hoy en adelante, lo
 * importado que nadie ha tocado. Lo de antes de hoy se queda.
 * @param {number} hogarId
 */
export async function quitar(hogarId) {
  await conTransaccion(async (cliente) => {
    await cliente.query('DELETE FROM calendarios_hogar WHERE hogar_id = $1', [hogarId]);
    await cliente.query(
      `DELETE FROM cuadrante
        WHERE hogar_id = $1 AND evento_uid IS NOT NULL
          AND fecha >= (SELECT (now() AT TIME ZONE zona_horaria)::date FROM hogares WHERE id = $1)`,
      [hogarId]
    );
  });
}

/**
 * Sincronizo el calendario de la casa con el cuadrante.
 *
 * El turno se "reserva" con un solo UPDATE: si han pasado menos de 30
 * minutos desde el último intento (y no me piden forzar), no hace nada y no
 * pido nada a Google. Como el UPDATE es atómico, si se abre Semana en dos
 * móviles a la vez, solo uno sincroniza.
 * @param {number} hogarId
 * @param {{ forzar?: boolean }} [opciones] forzar: "Sincronizar ahora".
 * @returns {Promise<{ sincronizado: boolean, cambios: Cambios | null, estado: EstadoCalendario }>}
 */
export async function sincronizar(hogarId, { forzar = false } = {}) {
  const { rows } = await pool.query(
    `UPDATE calendarios_hogar
        SET intentado_en = now()
      WHERE hogar_id = $1
        AND ($2 OR intentado_en IS NULL OR intentado_en < now() - make_interval(mins => $3))
      RETURNING direccion_cifrada`,
    [hogarId, forzar, MINUTOS_ENTRE_SINCRONIZACIONES]
  );
  if (rows.length === 0) return { sincronizado: false, cambios: null, estado: await estadoCalendario(hogarId) };

  try {
    let direccion;
    try {
      direccion = descifrar(rows[0].direccion_cifrada, config.claveCalendario, contexto(hogarId));
    } catch {
      // Ha cambiado CLAVE_CALENDARIO (o la fila está rota): hay que volver a pegarla.
      throw Object.assign(new Error('Calendario: CLAVE'), { codigo: 'CLAVE' });
    }
    const casa = await datosDeCasa(pool, hogarId);
    const citas = await leerCitas(direccion, casa);
    const cambios = await conTransaccion(async (cliente) => {
      const hechos = await aplicar(cliente, hogarId, citas, casa);
      await cliente.query('UPDATE calendarios_hogar SET sincronizado_en = now(), error = NULL WHERE hogar_id = $1', [hogarId]);
      return hechos;
    });
    return { sincronizado: true, cambios, estado: await estadoCalendario(hogarId) };
  } catch (error) {
    // Apunto el motivo (un código mío) y sigo: un calendario que falla no
    // rompe Semana. Si no es uno de mis motivos (la clave cambió, la base de
    // datos…), lo dejo subir: es un 500 de verdad.
    if (!error.codigo) throw error;
    await pool.query('UPDATE calendarios_hogar SET error = $2 WHERE hogar_id = $1', [hogarId, error.codigo]);
    return { sincronizado: false, cambios: null, estado: await estadoCalendario(hogarId) };
  }
}

/**
 * Al cambiar las horas de comer, lo importado puede caer en otros huecos:
 * borro el último intento para que la próxima visita a Semana sincronice
 * sin esperar los 30 minutos.
 * @param {number} hogarId
 */
export async function sincronizarPronto(hogarId) {
  await pool.query('UPDATE calendarios_hogar SET intentado_en = NULL WHERE hogar_id = $1', [hogarId]);
}
