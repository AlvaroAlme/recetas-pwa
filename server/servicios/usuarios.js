/**
 * @file Cuentas: crear una (registro) y entrar (login). Las rutas deciden
 * los códigos HTTP; aquí, si algo no cuadra, devuelvo null.
 */
import { randomBytes } from 'node:crypto';
import { pool } from '../bd/pool.js';
import { conTransaccion } from '../bd/transaccion.js';
import { comprobarContrasena, hashearContrasena } from './contrasenas.js';
import { cerrarOtrasSesiones, crearSesion } from './sesiones.js';
import { dejarHogar, nombreDeCasa } from './hogares.js';

/**
 * Lo que devuelve el login: quién eres, tu hogar y la sesión nueva (con el
 * token para la cookie). El registro ya no abre sesión (D-85).
 * @typedef {Object} Entrada
 * @property {{ id: number, email: string, nombre: string, rol: string, avatarSemilla: string }} usuario
 * @property {{ id: number, nombre: string }} hogar
 * @property {{ token: string, caducaEn: Date }} sesion
 */

// El hash de una contraseña que nadie conoce. Si alguien intenta entrar con
// un email que no existe, compruebo contra este: así la respuesta tarda lo
// mismo y no se puede averiguar qué emails están registrados midiendo
// tiempos (§9.2). Empieza a calcularse al cargar el archivo.
const HASH_FALSO = hashearContrasena(randomBytes(16).toString('hex'));

/**
 * La cuenta recién creada, aún sin confirmar (D-85): a quién mandar el enlace.
 * @typedef {{ id: number, nombre: string, email: string }} Alta
 */

/**
 * Crea la cuenta, su hogar ("Casa de Ana") y la deja como propietaria. Todo
 * en UNA transacción: o se crea todo, o nada. Ya ha aceptado las
 * condiciones (la validación lo exige): guardo cuándo (D-84).
 *
 * No abre sesión (D-85): hasta que confirme el email no puede entrar. Si
 * ya hay una cuenta con ese email SIN confirmar, la devuelvo tal cual (sin
 * cambiarle nada, tampoco la contraseña) para reenviarle el enlace: si no,
 * cualquiera podría cambiar la contraseña de una cuenta ajena pendiente.
 * @param {import('../../compartido/validacion.js').DatosRegistro} datos Ya validados.
 * @returns {Promise<Alta | null>} null si ya hay una cuenta CONFIRMADA con ese email.
 */
export async function registrar({ email, nombre, contrasena }) {
  // El hash va FUERA de la transacción: tarda unos 300 ms y no quiero tener
  // una conexión de la base de datos parada esperándolo.
  const hash = await hashearContrasena(contrasena);
  // El nombre puede tener 80 caracteres y el del hogar también: "Casa de " + 80 no cabría.
   const nombreHogar = nombreDeCasa(nombre);

  try {
    return await conTransaccion(async (cliente) => {
      const {
        rows: [usuario],
      } = await cliente.query(
        'INSERT INTO usuarios (email, nombre, hash_contrasena, condiciones_aceptadas_en) VALUES ($1, $2, $3, now()) RETURNING id, email, nombre, avatar_semilla',
        [email, nombre, hash]
      );
      const {
        rows: [hogar],
      } = await cliente.query('INSERT INTO hogares (nombre) VALUES ($1) RETURNING id, nombre', [nombreHogar]);
      await cliente.query('INSERT INTO miembros (usuario_id, hogar_id, rol) VALUES ($1, $2, $3)', [
        usuario.id,
        hogar.id,
        'propietario',
      ]);
      return { id: Number(usuario.id), nombre: usuario.nombre, email: usuario.email };
    });
  } catch (error) {
    // 23505 = se ha saltado un UNIQUE: ya existe una cuenta con ese email
    // (aunque dos personas se registren a la vez, solo entra una).
    if (error.code !== '23505') throw error;
    const { rows } = await pool.query('SELECT id, nombre, email FROM usuarios WHERE email = $1 AND email_confirmado_en IS NULL', [email]);
    return rows[0] ? { id: Number(rows[0].id), nombre: rows[0].nombre, email: rows[0].email } : null;
  }
}

/**
 * Comprueba el email y la contraseña y, si están bien, abre una sesión nueva.
 * Si la cuenta aún no ha confirmado el email (D-85), no la abro; lo digo
 * solo con la contraseña buena, para no contarle a nadie más si lo está.
 * @param {{ email: string, contrasena: string }} datos Ya validados (email en minúsculas).
 * @returns {Promise<Entrada | 'sin confirmar' | null>} null si el email no existe o la contraseña no coincide (sin decir cuál de las dos).
 */
export async function iniciarSesion({ email, contrasena }) {
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.nombre, u.avatar_semilla, u.hash_contrasena, u.email_confirmado_en, m.rol, h.id AS hogar_id, h.nombre AS hogar_nombre
       FROM usuarios u
       JOIN miembros m ON m.usuario_id = u.id
       JOIN hogares h ON h.id = m.hogar_id
      WHERE u.email = $1`,
    [email]
  );
  const fila = rows[0];

  // Compruebo SIEMPRE, exista el email o no, para tardar lo mismo.
  const correcta = await comprobarContrasena(contrasena, fila?.hash_contrasena ?? (await HASH_FALSO));
  if (!fila || !correcta) return null;
  if (!fila.email_confirmado_en) return 'sin confirmar';

  const sesion = await crearSesion(pool, Number(fila.id));
  return {
    usuario: { id: Number(fila.id), email: fila.email, nombre: fila.nombre, rol: fila.rol, avatarSemilla: fila.avatar_semilla },
    hogar: { id: Number(fila.hogar_id), nombre: fila.hogar_nombre },
    sesion,
  };
}

/**
 * Borra mi cuenta, pidiendo la contraseña (que nadie la borre con mi móvil
 * desbloqueado). Si era la única del hogar, el hogar se va con sus datos;
 * si no, la propiedad pasa a quien lleve más tiempo (dejarHogar). Al borrar
 * el usuario, el CASCADE cierra todas sus sesiones.
 * @param {number} usuarioId
 * @param {number} hogarId
 * @param {string} contrasena
 * @returns {Promise<boolean>} false si la contraseña no es la suya.
 */
export async function borrarCuenta(usuarioId, hogarId, contrasena) {
  const {
    rows: [fila],
  } = await pool.query('SELECT hash_contrasena FROM usuarios WHERE id = $1', [usuarioId]);
  if (!fila || !(await comprobarContrasena(contrasena, fila.hash_contrasena))) return false;

  await conTransaccion(async (cliente) => {
    // true: borrar la cuenta YA es la confirmación de que el hogar se va.
    await dejarHogar(cliente, usuarioId, hogarId, true);
    await cliente.query('DELETE FROM usuarios WHERE id = $1', [usuarioId]);
  });
  return true;
}

/**
 * La limpieza diaria (D-85): borro las cuentas que llevan más de 7 días sin
 * confirmar el email, con su casa. Nunca han entrado, así que su casa solo
 * las tiene a ellas (nadie ha podido unirse). Al borrar la casa se van sus
 * miembros (CASCADE); luego, la cuenta.
 */
export async function borrarSinConfirmar() {
  await conTransaccion(async (cliente) => {
    await cliente.query(
      `DELETE FROM hogares WHERE id IN (
         SELECT m.hogar_id FROM miembros m JOIN usuarios u ON u.id = m.usuario_id
          WHERE u.email_confirmado_en IS NULL AND u.created_at < now() - interval '7 days')`
    );
    await cliente.query("DELETE FROM usuarios WHERE email_confirmado_en IS NULL AND created_at < now() - interval '7 days'");
  });
}

// ============ Perfil (fase 9, D-52) ============

/**
 * Cambio mi nombre (Datos personales).
 * @param {number} usuarioId
 * @param {string} nombre Ya validado.
 * @returns {Promise<string>} El nombre guardado.
 */
export async function cambiarNombre(usuarioId, nombre) {
  const { rows } = await pool.query('UPDATE usuarios SET nombre = $2 WHERE id = $1 RETURNING nombre', [usuarioId, nombre]);
  return rows[0].nombre;
}

/**
 * Guardo mis preferencias alimentarias (D-79). Ya vienen validadas.
 * @param {number} usuarioId
 * @param {{ dietas: string[], ocultar: boolean }} alimentacion
 * @returns {Promise<{ dietas: string[], ocultar: boolean }>} Lo guardado.
 */
export async function cambiarAlimentacion(usuarioId, { dietas, ocultar }) {
  const { rows } = await pool.query(
    'UPDATE usuarios SET dietas = $2, ocultar_no_aptos = $3 WHERE id = $1 RETURNING dietas, ocultar_no_aptos',
    [usuarioId, dietas, ocultar]
  );
  return { dietas: rows[0].dietas, ocultar: rows[0].ocultar_no_aptos };
}

/**
 * "Otro avatar": le pido a la base de datos una semilla nueva con el MISMO
 * DEFAULT de la columna (008_perfil.sql), así la regla está en un solo sitio.
 * @param {number} usuarioId
 * @returns {Promise<string>} La semilla nueva.
 */
export async function nuevoAvatar(usuarioId) {
  const { rows } = await pool.query(
    'UPDATE usuarios SET avatar_semilla = DEFAULT WHERE id = $1 RETURNING avatar_semilla',
    [usuarioId]
  );
  return rows[0].avatar_semilla;
}

/**
 * Cambio mi contraseña, pidiendo la actual (que nadie la cambie con mi
 * móvil desbloqueado). Si la cambio, cierro mis OTRAS sesiones: si alguien
 * la conocía, es justo lo que quiero. La de este dispositivo sigue abierta.
 * @param {number} usuarioId
 * @param {{ actual: string, nueva: string }} datos Ya validados.
 * @param {string} tokenActual El de la cookie de esta petición.
 * @returns {Promise<number | null>} Cuántas sesiones he cerrado, o null si la actual no es la suya.
 */
export async function cambiarContrasena(usuarioId, { actual, nueva }, tokenActual) {
  const {
    rows: [fila],
  } = await pool.query('SELECT hash_contrasena FROM usuarios WHERE id = $1', [usuarioId]);
  if (!fila || !(await comprobarContrasena(actual, fila.hash_contrasena))) return null;

  // Igual que en el registro: el hash, FUERA de la transacción (tarda).
  const hash = await hashearContrasena(nueva);
  return conTransaccion(async (cliente) => {
    await cliente.query('UPDATE usuarios SET hash_contrasena = $2 WHERE id = $1', [usuarioId, hash]);
    return cerrarOtrasSesiones(cliente, usuarioId, tokenActual);
  });
}

/**
 * "Cerrar las demás sesiones" (Seguridad): todas menos la de este dispositivo.
 * @param {number} usuarioId
 * @param {string} tokenActual El de la cookie de esta petición.
 * @returns {Promise<number>} Cuántas he cerrado.
 */
export function cerrarMisOtrasSesiones(usuarioId, tokenActual) {
  return cerrarOtrasSesiones(pool, usuarioId, tokenActual);
}

/**
 * Marco que la persona ha aceptado el aviso de privacidad de la IA (SEC-04).
 * Si ya lo había aceptado, dejo la fecha de la primera vez.
 * @param {number} usuarioId
 */
export async function aceptarAvisoIa(usuarioId) {
  await pool.query(
    'UPDATE usuarios SET aviso_ia_aceptado_en = COALESCE(aviso_ia_aceptado_en, now()) WHERE id = $1',
    [usuarioId]
  );
}

/**
 * ¿Ha aceptado ya el aviso de privacidad de la IA?
 * @param {number} usuarioId
 * @returns {Promise<boolean>}
 */
export async function haAceptadoAvisoIa(usuarioId) {
  const { rows } = await pool.query(
    'SELECT aviso_ia_aceptado_en IS NOT NULL AS aceptado FROM usuarios WHERE id = $1',
    [usuarioId]
  );
  return rows[0]?.aceptado === true;
}

/**
 * Marco que la persona ha aceptado el aviso del CHAT (D-51): es otro aviso,
 * porque aquí se envían sus mensajes y se guarda la conversación.
 * @param {number} usuarioId
 */
export async function aceptarAvisoChat(usuarioId) {
  await pool.query(
    'UPDATE usuarios SET aviso_chat_aceptado_en = COALESCE(aviso_chat_aceptado_en, now()) WHERE id = $1',
    [usuarioId]
  );
}

/**
 * ¿Ha aceptado ya el aviso del chat?
 * @param {number} usuarioId
 * @returns {Promise<boolean>}
 */
export async function haAceptadoAvisoChat(usuarioId) {
  const { rows } = await pool.query(
    'SELECT aviso_chat_aceptado_en IS NOT NULL AS aceptado FROM usuarios WHERE id = $1',
    [usuarioId]
  );
  return rows[0]?.aceptado === true;
}