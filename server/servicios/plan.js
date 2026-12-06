/**
 * @file Cuadrante por fechas (D-48, D-50): tabla `cuadrante`.
 *
 * Como en el resto de servicios, TODAS las funciones reciben el hogar y
 * filtran por él (D-03). Un hueco sin receta, sin texto y sin "fuera de
 * casa" está VACÍO (por ejemplo, si se borró su receta): no lo devuelvo.
 */
import { pool } from '../bd/pool.js';
import { ErrorApi } from '../errores.js';
import { obtenerReceta, obtenerRecetas } from './recetas.js';

/**
 * @typedef {Object} Hueco
 * @property {string} fecha AAAA-MM-DD
 * @property {import('../../compartido/constantes.js').TipoComida} tipo
 * @property {{ id: number, nombre: string } | null} receta
 * @property {{ id: number, fechaLimite: string, ubicacion: string, consumido: boolean } | null} tupper
 *   Un tupper de casa (D-77). Su nombre va en `texto`, como un plato escrito:
 *   así se conserva aunque el tupper se consuma.
 * @property {string | null} texto
 * @property {boolean} fueraDeCasa
 * @property {import('../../compartido/constantes.js').GrupoAlimentos | null} grupo
 * @property {boolean} delCalendario Vino del calendario y nadie lo ha tocado (D-67).
 */

// La fecha la pido como texto (::text): si no, pg me da un Date a medianoche
// en la hora del servidor, y al pasarlo a JSON podría cambiar de día.
const COLUMNAS = `c.fecha::text AS fecha, c.tipo_comida, c.receta_id, r.nombre AS receta_nombre,
                  c.tupper_id, t.fecha_limite::text AS tupper_fecha_limite, t.ubicacion AS tupper_ubicacion,
                  t.consumido AS tupper_consumido,
                  c.texto_libre, c.fuera_de_casa, c.grupo, c.evento_uid IS NOT NULL AS del_calendario`;

// Cada hueco con su receta y su tupper, si los tiene (LEFT JOIN: si no, null).
const UNIONES = `LEFT JOIN recetas r ON r.id = c.receta_id
       LEFT JOIN tuppers t ON t.id = c.tupper_id`;

// Lo que cuenta como hueco con algo.
const NO_VACIO = '(c.receta_id IS NOT NULL OR c.texto_libre IS NOT NULL OR c.fuera_de_casa)';

/**
 * Una fila de la consulta → Hueco.
 * @param {any} fila
 * @returns {Hueco}
 */
function aHueco(fila) {
  return {
    fecha: fila.fecha,
    tipo: fila.tipo_comida,
    receta: fila.receta_id === null ? null : { id: Number(fila.receta_id), nombre: fila.receta_nombre },
    tupper:
      fila.tupper_id === null
        ? null
        : {
            id: Number(fila.tupper_id),
            fechaLimite: fila.tupper_fecha_limite,
            ubicacion: fila.tupper_ubicacion,
            consumido: fila.tupper_consumido,
          },
    texto: fila.texto_libre,
    fueraDeCasa: fila.fuera_de_casa,
    grupo: fila.grupo,
    // Solo si vino del calendario; NUNCA el evento_uid (es del calendario de la casa).
    delCalendario: fila.del_calendario,
  };
}

/**
 * Qué día es hoy en la casa, con su zona horaria (el servidor va en UTC).
 * @param {number} hogarId
 * @returns {Promise<string>} AAAA-MM-DD
 */
export async function hoyDelHogar(hogarId) {
  const { rows } = await pool.query('SELECT (now() AT TIME ZONE zona_horaria)::date::text AS hoy FROM hogares WHERE id = $1', [
    hogarId,
  ]);
  return rows[0].hoy;
}

/**
 * Los huecos con algo de una semana, del lunes al domingo.
 * @param {number} hogarId
 * @param {string} lunes
 * @returns {Promise<Hueco[]>}
 */
export async function listarSemana(hogarId, lunes) {
  // Comida antes que cena. Por orden alfabético saldría al revés ('ce' < 'co'):
  // ordeno por "¿es cena?", y false va antes que true.
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS}
       FROM cuadrante c
       ${UNIONES}
      WHERE c.hogar_id = $1 AND c.fecha BETWEEN $2::date AND $2::date + 6 AND ${NO_VACIO}
      ORDER BY c.fecha, c.tipo_comida = 'cena'`,
    [hogarId, lunes]
  );
  return rows.map(aHueco);
}

/**
 * Los huecos de un día, cada receta COMPLETA (con sus ingredientes): es lo
 * que abre el aviso, para calcular qué tengo y qué me falta (P-15).
 * @param {number} hogarId
 * @param {string} fecha
 * @returns {Promise<(Omit<Hueco, 'receta'> & { receta: Awaited<ReturnType<typeof obtenerReceta>> })[]>}
 */
export async function obtenerDia(hogarId, fecha) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS}
       FROM cuadrante c
       ${UNIONES}
      WHERE c.hogar_id = $1 AND c.fecha = $2 AND ${NO_VACIO}
      ORDER BY c.tipo_comida = 'cena'`,
    [hogarId, fecha]
  );
  // Como mucho dos huecos (comida y cena): dos consultas más, como mucho.
  return Promise.all(
    rows.map(async (fila) => ({
      ...aHueco(fila),
      receta: fila.receta_id === null ? null : await obtenerReceta(hogarId, Number(fila.receta_id)),
    }))
  );
}

/**
 * Los huecos con algo de siete días seguidos desde cualquier día, cada
 * receta COMPLETA, como obtenerDia: es "Hoy comes" deslizante de Inicio
 * (D-70). Dos consultas en total: los huecos y, de una vez, sus recetas.
 * @param {number} hogarId
 * @param {string} desde AAAA-MM-DD, ya comprobada.
 * @returns {Promise<(Omit<Hueco, 'receta'> & { receta: Awaited<ReturnType<typeof obtenerReceta>> })[]>}
 */
export async function listarDias(hogarId, desde) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS}
       FROM cuadrante c
       ${UNIONES}
      WHERE c.hogar_id = $1 AND c.fecha BETWEEN $2::date AND $2::date + 6 AND ${NO_VACIO}
      ORDER BY c.fecha, c.tipo_comida = 'cena'`,
    [hogarId, desde]
  );
  // La misma receta dos días (lentejas el lunes y el martes) la pido una vez: el Set no repite.
  const ids = [...new Set(rows.filter((fila) => fila.receta_id !== null).map((fila) => Number(fila.receta_id)))];
  const recetas = await obtenerRecetas(hogarId, ids);
  return rows.map((fila) => ({
    ...aHueco(fila),
    // ?? null: si la receta se borró justo entre las dos consultas, el hueco sale sin ella.
    receta: fila.receta_id === null ? null : (recetas.get(Number(fila.receta_id)) ?? null),
  }));
}

/**
 * Los huecos con algo de unas fechas sueltas: lo que hay ahora donde el
 * chat propone poner algo (D-51).
 * @param {number} hogarId
 * @param {string[]} fechas AAAA-MM-DD, ya comprobadas.
 * @param {import('pg').Pool | import('pg').PoolClient} [cliente]
 * @returns {Promise<Hueco[]>}
 */
export async function huecosDeFechas(hogarId, fechas, cliente = pool) {
  if (fechas.length === 0) return [];
  const { rows } = await cliente.query(
    `SELECT ${COLUMNAS}
       FROM cuadrante c
       ${UNIONES}
      WHERE c.hogar_id = $1 AND c.fecha = ANY($2::date[]) AND ${NO_VACIO}`,
    [hogarId, fechas]
  );
  return rows.map(aHueco);
}

/**
 * Guardo un hueco: si ya tenía algo, lo SUSTITUYO entero (por eso el
 * DO UPDATE pone las cuatro columnas, también las que vienen a null). Y si
 * venía del calendario, deja de ser importado (evento_uid = NULL): lo ha
 * tocado la persona y la sincronización ya no lo cambia (D-67).
 * @param {number} hogarId
 * @param {string} fecha
 * @param {import('../../compartido/constantes.js').TipoComida} tipo
 * @param {import('../../compartido/validacion.js').DatosHueco} datos
 * @param {import('pg').Pool | import('pg').PoolClient} [cliente] Una transacción
 *   de quien me llama (guardar una tarjeta del chat, D-51); si no, el grupo.
 * @returns {Promise<Hueco>}
 * @throws {ErrorApi} 404 NO_EXISTE si la receta (o el tupper) no existe, es de otro hogar
 *   o el tupper ya se ha consumido.
 */
export async function guardarHueco(hogarId, fecha, tipo, { recetaId, tupperId = null, texto, fueraDeCasa, grupo }, cliente = pool) {
  // Un tupper (D-77): tiene que ser de casa y no estar consumido. Su nombre
  // va en texto_libre, para que el hueco lo conserve.
  let textoLibre = texto;
  if (tupperId !== null) {
    const { rows } = await cliente.query('SELECT nombre FROM tuppers WHERE id = $1 AND hogar_id = $2 AND NOT consumido', [
      tupperId,
      hogarId,
    ]);
    if (rows.length === 0) throw new ErrorApi(404, 'NO_EXISTE', 'Este tupper ya no está en casa.');
    textoLibre = rows[0].nombre;
  }
  try {
    // El CTE (WITH) me deja hacer el INSERT y, en la misma consulta, unir
    // la fila guardada con su receta para devolver el nombre.
    const { rows } = await cliente.query(
      `WITH c AS (
         INSERT INTO cuadrante (hogar_id, fecha, tipo_comida, receta_id, tupper_id, texto_libre, fuera_de_casa, grupo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (hogar_id, fecha, tipo_comida) DO UPDATE
           SET receta_id = EXCLUDED.receta_id, tupper_id = EXCLUDED.tupper_id, texto_libre = EXCLUDED.texto_libre,
               fuera_de_casa = EXCLUDED.fuera_de_casa, grupo = EXCLUDED.grupo, evento_uid = NULL
         RETURNING *
       )
       SELECT ${COLUMNAS} FROM c ${UNIONES}`,
      [hogarId, fecha, tipo, recetaId, tupperId, textoLibre, fueraDeCasa, grupo]
    );
    return aHueco(rows[0]);
  } catch (error) {
    // 23503 = se ha saltado una FK: la receta (o el tupper) no existe o no
    // es de este hogar (la FK compuesta lo comprueba por mí, incluso si
    // alguien la borra justo a la vez). Para quien llama, da igual cuál.
    if (error.code === '23503') {
      throw new ErrorApi(404, 'NO_EXISTE', tupperId !== null ? 'Este tupper ya no está en casa.' : 'Esta receta ya no existe.');
    }
    throw error;
  }
}

/**
 * Vacío un hueco. Si ya estaba vacío, no pasa nada (lo que se quería ya es así).
 *
 * Si venía del calendario (D-67), NO borro la fila: la dejo vacía y sin
 * evento_uid. Una fila vacía no se ve (NO_VACIO), pero ocupa el hueco: la
 * próxima sincronización ve que hay fila (ON CONFLICT DO NOTHING) y no
 * vuelve a meter la cita que la persona quitó a mano.
 * @param {number} hogarId
 * @param {string} fecha
 * @param {import('../../compartido/constantes.js').TipoComida} tipo
 */
export async function vaciarHueco(hogarId, fecha, tipo) {
  const { rowCount } = await pool.query(
    `UPDATE cuadrante
        SET receta_id = NULL, tupper_id = NULL, texto_libre = NULL, fuera_de_casa = false, grupo = NULL, evento_uid = NULL
      WHERE hogar_id = $1 AND fecha = $2 AND tipo_comida = $3 AND evento_uid IS NOT NULL`,
    [hogarId, fecha, tipo]
  );
  if (rowCount === 0) {
    await pool.query('DELETE FROM cuadrante WHERE hogar_id = $1 AND fecha = $2 AND tipo_comida = $3', [hogarId, fecha, tipo]);
  }
}

/**
 * Limpieza (la hace la tarea de avisos): los huecos de hace más de un año,
 * que ya no se pueden ver (D-50), y los avisos del plan enviados hace más
 * de 7 días, que ya no pueden repetirse. current_date es el día del
 * servidor (UTC): con estos márgenes, un día arriba o abajo da igual.
 */
export async function borrarAntiguos() {
  await pool.query('DELETE FROM cuadrante WHERE fecha < current_date - 366');
  await pool.query('DELETE FROM avisos_plan_enviados WHERE fecha < current_date - 7');
}
