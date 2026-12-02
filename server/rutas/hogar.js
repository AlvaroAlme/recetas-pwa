/**
 * @file Rutas de /api/hogar: cambiar la casa, invitar, unirse, salir y, desde
 * la fase 20 (D-67), su calendario. Todas con sesión (exigirSesion va delante
 * en app.js), así que req.usuario y req.hogarId existen.
 */
import { Router } from 'express';
import * as agenda from '../agenda.js';
import { limiteConectarCalendario, limiteInvitaciones, limiteSincronizarCalendario, limiteUnirse } from '../middlewares/limite.js';
import { config } from '../config.js';
import { ErrorApi } from '../errores.js';
import { leerCambiosHogar, leerDireccionCalendario, leerForzar, leerUnirse } from '../validacion/hogar.js';
import * as calendarios from '../servicios/calendarios.js';
import * as hogares from '../servicios/hogares.js';

export const rutasHogar = Router();

// PATCH /api/hogar: { nombre?, zonaHoraria?, horaAvisoPlan?, comidaDesde…cenaHasta? }.
// Cualquiera de la casa puede.
rutasHogar.patch('/', async (req, res) => {
  const cambios = leerCambiosHogar(req.body);
  const hogar = await hogares.actualizarHogar(req.hogarId, cambios);
  // Con otra zona, las 10:00 de los avisos son otro instante; con otra hora,
  // el aviso del plan también cambia de momento.
  if (cambios.zonaHoraria || cambios.horaAvisoPlan) await agenda.recalcular();
  // Con otras horas de comer (o en otra zona), las citas caen en otros huecos.
  if (cambios.franjas || cambios.zonaHoraria) await calendarios.sincronizarPronto(req.hogarId);
  res.json({ hogar });
});

// --- Calendario (fase 20, D-67). La dirección NUNCA va en una respuesta. ---

/** Qué digo cuando no se puede leer el calendario al conectarlo (por campo, bajo el cuadro de texto). */
const MENSAJES_CALENDARIO = {
  NO_PERMITIDA: 'Esa dirección no es de Google Calendar. Copia la "Dirección secreta en formato iCal".',
  SIN_RESPUESTA: 'Google no ha respondido. Prueba otra vez dentro de un rato.',
  NO_ENCONTRADO: 'Google no encuentra ese calendario. Puede que la dirección se haya cambiado: copia la nueva.',
  DEMASIADO_GRANDE: 'Ese calendario es demasiado grande para leerlo.',
  NO_ES_CALENDARIO: 'En esa dirección no hay un calendario. Copia la "Dirección secreta en formato iCal".',
};

// GET /api/hogar/calendario: si hay calendario, cuándo se sincronizó y si falló.
rutasHogar.get('/calendario', async (req, res) => {
  res.json({ calendario: await calendarios.estadoCalendario(req.hogarId) });
});

// PUT /api/hogar/calendario: { direccion }. Lo leo una vez; si va bien, lo guardo (cifrado).
rutasHogar.put('/calendario', limiteConectarCalendario, async (req, res) => {
  // Primero el formato: si no es de Google, 400 y ni la pido.
  const direccion = leerDireccionCalendario(req.body, config.origenCalendarioPruebas);
  let resultado;
  try {
    resultado = await calendarios.conectar(req.hogarId, direccion);
  } catch (error) {
    if (!error.codigo) throw error;
    // 400 con el campo: la pantalla lo pone bajo el cuadro de texto. Sin la dirección.
    throw new ErrorApi(400, 'CALENDARIO_NO_VALE', MENSAJES_CALENDARIO[error.codigo] ?? MENSAJES_CALENDARIO.SIN_RESPUESTA, {
      campos: { direccion: MENSAJES_CALENDARIO[error.codigo] ?? MENSAJES_CALENDARIO.SIN_RESPUESTA },
      reintentable: error.codigo === 'SIN_RESPUESTA',
    });
  }
  res.json({ calendario: resultado.estado, citas: resultado.citas, cambios: resultado.cambios });
});

// DELETE /api/hogar/calendario: lo quito (y lo importado de hoy en adelante que nadie tocó).
rutasHogar.delete('/calendario', async (req, res) => {
  await calendarios.quitar(req.hogarId);
  res.status(204).end();
});

// POST /api/hogar/calendario/sincronizar: { forzar? }. Al abrir Semana, sin forzar
// (el servidor decide si toca: cada 30 min); "Sincronizar ahora", con forzar.
rutasHogar.post('/calendario/sincronizar', limiteSincronizarCalendario, async (req, res) => {
  const resultado = await calendarios.sincronizar(req.hogarId, { forzar: leerForzar(req.body) });
  res.json({ sincronizado: resultado.sincronizado, cambios: resultado.cambios, calendario: resultado.estado });
});

// POST /api/hogar/invitaciones: un código para que alguien se una a mi hogar.
rutasHogar.post('/invitaciones', limiteInvitaciones, async (req, res) => {
  const invitacion = await hogares.crearInvitacion(req.hogarId, req.usuario.id);
  res.status(201).json(invitacion);
});

/** Qué contesto en cada motivo por el que no se ha podido unir. */
const ERRORES_UNIRSE = {
  NO_VALIDO: [404, 'NO_EXISTE', 'Ese código no es válido o ha caducado. Pide uno nuevo.'],
  USADO: [409, 'CONFLICTO', 'Ese código ya se ha usado. Pide uno nuevo.'],
  MISMO_HOGAR: [409, 'CONFLICTO', 'Ya estás en ese hogar.'],
  CONFIRMAR_BORRADO: [
    409,
    'CONFIRMAR_BORRADO',
    'Si te unes, se borrará tu hogar actual con todo lo que tiene. ¿Quieres seguir?',
  ],
};

// POST /api/hogar/unirse: { codigo, confirmarBorrado? }.
rutasHogar.post('/unirse', limiteUnirse, async (req, res) => {
  const { codigo, confirmarBorrado } = leerUnirse(req.body);
  const resultado = await hogares.unirse(req.usuario.id, req.hogarId, codigo, confirmarBorrado);
  if (!resultado.ok) {
    const [estado, codigoError, mensaje] = ERRORES_UNIRSE[resultado.motivo];
    throw new ErrorApi(estado, codigoError, mensaje);
  }
  res.json({ hogar: resultado.hogar });
});

// POST /api/hogar/salir: me voy a un hogar nuevo, vacío y mío.
rutasHogar.post('/salir', async (req, res) => {
  const resultado = await hogares.salir(req.usuario, req.hogarId);
  if (!resultado.ok) {
    throw new ErrorApi(409, 'CONFLICTO', 'Eres la única persona de este hogar: no puedes salir de él.');
  }
  res.json({ hogar: resultado.hogar });
});

