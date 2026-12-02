/**
 * @file Leer un calendario iCal (D-67): de un archivo .ics saco las citas
 * que caen en la comida o en la cena de la casa, día a día. No pido nada a
 * la red ni a la base de datos: me pasan el texto y yo calculo. Así se
 * prueba con calendarios escritos a mano (pruebas/calendario.test.js).
 *
 * Lo difícil lo hace ical.js (de Mozilla): leer el formato, las reglas de
 * los eventos que se repiten (RRULE), los días quitados (EXDATE), las veces
 * cambiadas (un VEVENT con RECURRENCE-ID) y las zonas horarias (VTIMEZONE).
 * Yo paso cada vez a la hora de la casa y miro si pisa una franja.
 */
import ICAL from 'ical.js';

/** Un hueco se llena con un evento que pisa su franja; los de día entero, no. */
const TIPOS = /** @type {const} */ (['comida', 'cena']);

/** El título va de nota de "Fuera de casa": como mucho 80 caracteres (D-50). */
const MAX_TITULO = 80;

/**
 * Tope de veces que recorro un evento que se repite. Uno diario desde hace
 * 20 años son unas 7300: con 20000 cabe y, si una regla está mal escrita y
 * no acaba nunca, no me quedo colgado.
 */
const MAX_VECES = 20000;

/**
 * Tope de vueltas para el calendario ENTERO (revisión de seguridad de la
 * fase 21): con el tope por evento, 100 eventos que se repiten cada minuto
 * bloquearían el servidor unos 14 segundos (Node hace una cosa cada vez, y
 * mientras tanto nadie más recibe respuesta). 50000 son menos de 0,4 s.
 * Si se pasa, el calendario es "demasiado grande".
 */
const MAX_VUELTAS_CALENDARIO = 50000;

/** Minutos de un día: el final de un evento que sigue al día siguiente. */
const MINUTOS_DIA = 24 * 60;

/**
 * @typedef {{ comida: [string, string], cena: [string, string] }} Franjas
 *   Las horas de la casa, "HH:MM": desde (incluida) y hasta (sin incluir).
 *
 * @typedef {Object} Cita
 * @property {string} fecha AAAA-MM-DD, en la hora de la casa.
 * @property {'comida' | 'cena'} tipo
 * @property {string} titulo Para la nota de "Fuera de casa".
 * @property {string} uid "<UID>|<fecha de esa vez>": para reconocerla al sincronizar.
 * @property {string} inicio Cuándo empieza (ISO, UTC): si dos caen en el mismo hueco, gana la primera.
 */

/**
 * "13:30" → 810 (minutos desde medianoche).
 * @param {string} hora
 */
function minutos(hora) {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Un formateador por zona, creado una sola vez: crearlo es lo que más
 * cuesta, y un evento diario de hace años pasa por aquí miles de veces.
 * @type {Map<string, Intl.DateTimeFormat>}
 */
const formateadores = new Map();

/**
 * Fecha y minutos de un instante en la hora de la casa. Uso Intl, que ya
 * sabe los cambios de hora de cada zona.
 * @param {Date} instante
 * @param {string} zona 'Europe/Madrid'
 * @returns {{ fecha: string, minutos: number }}
 */
function enHoraDeCasa(instante, zona) {
  let formateador = formateadores.get(zona);
  if (!formateador) {
    formateador = new Intl.DateTimeFormat('en-CA', {
      timeZone: zona,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formateadores.set(zona, formateador);
  }
  const partes = Object.fromEntries(formateador.formatToParts(instante).map(({ type, value }) => [type, value]));
  return { fecha: `${partes.year}-${partes.month}-${partes.day}`, minutos: Number(partes.hour) * 60 + Number(partes.minute) };
}

/**
 * Una hora de ical.js en la hora de la casa. Si el evento trae zona
 * (TZID con su VTIMEZONE) o es UTC, toJSDate() da el instante exacto. Si es
 * "flotante" (sin zona), la hora vale tal cual en la casa.
 * @param {ICAL.Time} hora
 * @param {string} zona
 */
function horaDeCasa(hora, zona) {
  if (hora.zone === ICAL.Timezone.localTimezone) {
    const fecha = `${hora.year}-${String(hora.month).padStart(2, '0')}-${String(hora.day).padStart(2, '0')}`;
    return { fecha, minutos: hora.hour * 60 + hora.minute };
  }
  return enHoraDeCasa(hora.toJSDate(), zona);
}

/**
 * El día siguiente a una fecha AAAA-MM-DD (en UTC: sin cambios de hora).
 * @param {string} fecha
 */
function diaSiguiente(fecha) {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + 1);
  return dia.toISOString().slice(0, 10);
}

/**
 * "Comida de empresa", recortado a 80 y sin saltos de línea. Google pone
 * "Ocupado" en los calendarios que solo enseñan si estás libre.
 * @param {string | null} resumen
 */
function tituloDe(resumen) {
  const limpio = (resumen ?? '').replace(/\s+/g, ' ').trim() || 'Cita';
  return limpio.length > MAX_TITULO ? `${limpio.slice(0, MAX_TITULO - 1)}…` : limpio;
}

/**
 * Todas las citas del calendario entre dos fechas (de la casa) que pisan
 * la comida o la cena, una por hueco: si dos caen en el mismo, la que
 * empieza antes.
 * @param {string} ics El archivo .ics entero.
 * @param {{ desde: string, hasta: string, zona: string, franjas: Franjas }} opciones
 *   desde (incluida) y hasta (sin incluir): AAAA-MM-DD.
 * @returns {Cita[]} Ordenadas por fecha y tipo.
 * @throws {Error} Si el texto no es un calendario (lo digo con `codigo = 'NO_ES_CALENDARIO'`).
 */
export function citasEnFranjas(ics, opciones) {
  // ical.js guarda las zonas horarias en un registro COMÚN a todo el
  // servidor: si no lo vacío, el VTIMEZONE de una casa (uno falso, a
  // propósito) cambiaría las horas del calendario de otra. Esta función no
  // espera a nada (no hay await), así que nadie más lee entre medias.
  ICAL.TimezoneService.reset();
  try {
    return leerCitas(ics, opciones);
  } catch (error) {
    // Lo que no sea uno de mis motivos es un archivo raro (una regla que
    // ical.js no entiende…): para quien conecta, "no es un calendario", no un 500.
    if (error.codigo) throw error;
    throw Object.assign(new Error('No es un calendario iCal.'), { codigo: 'NO_ES_CALENDARIO' });
  } finally {
    ICAL.TimezoneService.reset();
  }
}

/**
 * Lo de dentro de citasEnFranjas(), con el registro de zonas ya limpio.
 * @param {string} ics
 * @param {{ desde: string, hasta: string, zona: string, franjas: Franjas }} opciones
 * @returns {Cita[]}
 */
function leerCitas(ics, { desde, hasta, zona, franjas }) {
  let calendario;
  try {
    calendario = new ICAL.Component(ICAL.parse(ics));
  } catch {
    throw Object.assign(new Error('No es un calendario iCal.'), { codigo: 'NO_ES_CALENDARIO' });
  }
  if (calendario.name !== 'vcalendar') throw Object.assign(new Error('No es un calendario iCal.'), { codigo: 'NO_ES_CALENDARIO' });

  // Las zonas horarias que trae el propio archivo (Google manda las suyas).
  for (const zonaIcs of calendario.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(zonaIcs);

  // Agrupo por UID: el evento "maestro" y sus veces cambiadas (RECURRENCE-ID).
  /** @type {Map<string, { maestro: ICAL.Component | null, cambios: ICAL.Component[] }>} */
  const porUid = new Map();
  for (const vevento of calendario.getAllSubcomponents('vevent')) {
    const uid = vevento.getFirstPropertyValue('uid') ?? '';
    const grupo = porUid.get(uid) ?? { maestro: null, cambios: [] };
    if (vevento.hasProperty('recurrence-id')) grupo.cambios.push(vevento);
    else grupo.maestro = vevento;
    porUid.set(uid, grupo);
  }

  // Dos días antes de "desde", en UTC: una vez que empieza antes de esto no
  // puede llegar a la ventana (salvo que la hayan cambiado de día), así que
  // ni la paso a la hora de la casa. Dos días cubren cualquier zona horaria.
  const limite = new Date(`${desde}T00:00:00Z`).getTime() - 2 * MINUTOS_DIA * 60 * 1000;

  /** @type {Map<string, Cita>} la mejor de cada hueco ("2026-12-03|comida") */
  const porHueco = new Map();
  const rangos = TIPOS.map((tipo) => ({ tipo, desde: minutos(franjas[tipo][0]), hasta: minutos(franjas[tipo][1]) }));

  /**
   * Una vez de un evento: la miro día a día (un viaje de tres días llena
   * las tres comidas y las tres cenas).
   * @param {ICAL.Component} componente La vez concreta (el maestro o su cambio).
   * @param {ICAL.Time} inicio
   * @param {ICAL.Time} fin
   * @param {string} uid
   */
  function apuntar(componente, inicio, fin, uid) {
    if (inicio.isDate) return; // de día entero: no dice a qué hora no estás
    if (componente.getFirstPropertyValue('status') === 'CANCELLED') return;
    const a = horaDeCasa(inicio, zona);
    const b = horaDeCasa(fin, zona);
    const titulo = tituloDe(componente.getFirstPropertyValue('summary'));
    const clave = `${uid}|${a.fecha}`;
    const instante = inicio.toJSDate().toISOString();

    for (let fecha = a.fecha; fecha <= b.fecha && fecha < hasta; fecha = diaSiguiente(fecha)) {
      if (fecha < desde) continue;
      const empieza = fecha === a.fecha ? a.minutos : 0;
      const acaba = fecha === b.fecha ? b.minutos : MINUTOS_DIA;
      for (const rango of rangos) {
        // Se pisan si el evento empieza antes de que acabe la franja y acaba después de que empiece.
        if (empieza < rango.hasta && acaba > rango.desde) {
          const hueco = `${fecha}|${rango.tipo}`;
          const actual = porHueco.get(hueco);
          if (!actual || instante < actual.inicio) porHueco.set(hueco, { fecha, tipo: rango.tipo, titulo, uid: clave, inicio: instante });
        }
      }
    }
  }

  // Las vueltas de todos los eventos juntos (MAX_VUELTAS_CALENDARIO).
  let vueltas = 0;
  const otraVuelta = () => {
    vueltas += 1;
    if (vueltas > MAX_VUELTAS_CALENDARIO) throw Object.assign(new Error('Calendario demasiado grande.'), { codigo: 'DEMASIADO_GRANDE' });
  };

  for (const [uid, { maestro, cambios }] of porUid) {
    otraVuelta();
    if (!maestro) {
      // Solo hay veces cambiadas (raro): las tomo como eventos sueltos.
      for (const cambio of cambios) {
        const evento = new ICAL.Event(cambio);
        apuntar(cambio, evento.startDate, evento.endDate, uid);
      }
      continue;
    }
    const evento = new ICAL.Event(maestro);
    for (const cambio of cambios) evento.relateException(cambio);

    if (!evento.isRecurring()) {
      apuntar(maestro, evento.startDate, evento.endDate, uid);
      continue;
    }
    const iterador = evento.iterator();
    for (let veces = 0, hora = iterador.next(); hora && veces < MAX_VECES; veces++, hora = iterador.next()) {
      otraVuelta();
      // Las de hace mucho, de largo (si no hay veces cambiadas que las puedan traer aquí).
      if (cambios.length === 0 && hora.toJSDate().getTime() < limite) continue;
      // getOccurrenceDetails ya me da la vez cambiada si la hay (otra hora, otro título).
      const { startDate, endDate, item } = evento.getOccurrenceDetails(hora);
      if (horaDeCasa(startDate, zona).fecha >= hasta) break;
      apuntar(item.component, startDate, endDate, uid);
    }
  }

  // La comida antes que la cena (por orden alfabético iría al revés).
  return [...porHueco.values()].sort((x, y) => x.fecha.localeCompare(y.fecha) || TIPOS.indexOf(x.tipo) - TIPOS.indexOf(y.tipo));
}
