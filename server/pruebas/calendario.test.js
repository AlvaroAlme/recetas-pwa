/**
 * @file Pruebas de la fase 20 (D-67): server/cifrado.js (la dirección del
 * calendario, con AES-256-GCM) y server/servicios/leerCalendario.js (qué
 * citas caen en la comida o la cena), con calendarios escritos a mano como
 * los que manda Google.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { cifrar, descifrar } from '../cifrado.js';
import { citasEnFranjas } from '../servicios/leerCalendario.js';

const DIRECCION = 'https://calendar.google.com/calendar/ical/ana%40gmail.com/private-0123456789abcdef/basic.ics';

describe('cifrar() y descifrar()', () => {
  const clave = randomBytes(32);

  it('lo que cifro lo vuelvo a leer, y el cifrado no deja ver la dirección', () => {
    const guardado = cifrar(DIRECCION, clave, 'calendario:12');
    assert.match(guardado, /^v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
    assert.ok(!guardado.includes('calendar.google.com'));
    assert.equal(descifrar(guardado, clave, 'calendario:12'), DIRECCION);
  });

  it('la misma dirección cifrada dos veces da dos textos distintos (el IV es nuevo cada vez)', () => {
    assert.notEqual(cifrar(DIRECCION, clave, 'calendario:12'), cifrar(DIRECCION, clave, 'calendario:12'));
  });

  it('no se descifra con otra clave, en otra casa ni si alguien lo cambia', () => {
    const guardado = cifrar(DIRECCION, clave, 'calendario:12');
    assert.throws(() => descifrar(guardado, randomBytes(32), 'calendario:12'));
    assert.throws(() => descifrar(guardado, clave, 'calendario:13'));
    const [version, iv, etiqueta, cifrado] = guardado.split('.');
    const cambiado = Buffer.from(cifrado, 'base64url');
    cambiado[0] ^= 1; // un solo bit
    assert.throws(() => descifrar([version, iv, etiqueta, cambiado.toString('base64url')].join('.'), clave, 'calendario:12'));
    assert.throws(() => descifrar('v2.a.b.c', clave, 'calendario:12'), /formato/);
  });
});

/** La zona de Madrid tal como la manda Google en cada .ics. */
const MADRID = `BEGIN:VTIMEZONE
TZID:Europe/Madrid
X-LIC-LOCATION:Europe/Madrid
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`;

/**
 * Un calendario con sus eventos (cada uno, las líneas de dentro del VEVENT).
 * @param {string[]} eventos
 */
function calendario(...eventos) {
  return [
    'BEGIN:VCALENDAR',
    'PRODID:-//Google Inc//Google Calendar 70.9054//EN',
    'VERSION:2.0',
    MADRID,
    ...eventos.map((evento) => `BEGIN:VEVENT\n${evento}\nEND:VEVENT`),
    'END:VCALENDAR',
  ].join('\r\n');
}

const OPCIONES = {
  desde: '2026-11-30',
  hasta: '2027-01-25',
  zona: 'Europe/Madrid',
  franjas: { comida: ['13:00', '16:00'], cena: ['20:00', '23:00'] },
};

/** Solo lo que miro en cada prueba: "2026-12-03 comida Comida de empresa". */
const resumen = (citas) => citas.map(({ fecha, tipo, titulo }) => `${fecha} ${tipo} ${titulo}`);

describe('citasEnFranjas()', () => {
  it('la "Comida de empresa" del jueves llena su comida', () => {
    const ics = calendario('UID:empresa@google.com\nDTSTART;TZID=Europe/Madrid:20261203T140000\nDTEND;TZID=Europe/Madrid:20261203T160000\nSUMMARY:Comida de empresa');
    const citas = citasEnFranjas(ics, OPCIONES);
    assert.deepEqual(resumen(citas), ['2026-12-03 comida Comida de empresa']);
    assert.equal(citas[0].uid, 'empresa@google.com|2026-12-03');
  });

  it('una hora en UTC (con Z) se pasa a la hora de la casa', () => {
    // 19:30 UTC son las 20:30 en Madrid en invierno: la cena.
    const ics = calendario('UID:cena@google.com\nDTSTART:20261210T193000Z\nDTEND:20261210T213000Z\nSUMMARY:Cena con Laura');
    assert.deepEqual(resumen(citasEnFranjas(ics, OPCIONES)), ['2026-12-10 cena Cena con Laura']);
  });

  it('los de día entero y los que no pisan ninguna franja no cuentan', () => {
    const ics = calendario(
      'UID:cumple@google.com\nDTSTART;VALUE=DATE:20261205\nDTEND;VALUE=DATE:20261206\nSUMMARY:Cumpleaños de mamá',
      'UID:dentista@google.com\nDTSTART;TZID=Europe/Madrid:20261205T170000\nDTEND;TZID=Europe/Madrid:20261205T183000\nSUMMARY:Dentista'
    );
    assert.deepEqual(citasEnFranjas(ics, OPCIONES), []);
  });

  it('basta con que pise la franja: una reunión de 12 a 13:30 llena la comida', () => {
    const ics = calendario('UID:reunion@google.com\nDTSTART;TZID=Europe/Madrid:20261204T120000\nDTEND;TZID=Europe/Madrid:20261204T133000\nSUMMARY:Reunión');
    assert.deepEqual(resumen(citasEnFranjas(ics, OPCIONES)), ['2026-12-04 comida Reunión']);
  });

  it('las franjas son las de la casa', () => {
    const ics = calendario('UID:tarde@google.com\nDTSTART;TZID=Europe/Madrid:20261204T150000\nDTEND;TZID=Europe/Madrid:20261204T153000\nSUMMARY:Café');
    const tarde = { ...OPCIONES, franjas: { comida: ['14:00', '15:00'], cena: ['21:00', '23:00'] } };
    assert.deepEqual(citasEnFranjas(ics, tarde), []);
  });

  it('un evento que se repite cada semana sale todas las semanas, con sus excepciones', () => {
    const ics = calendario(
      // Comida con mis padres, los domingos de 14 a 16.
      'UID:padres@google.com\nDTSTART;TZID=Europe/Madrid:20261115T140000\nDTEND;TZID=Europe/Madrid:20261115T160000\nRRULE:FREQ=WEEKLY;BYDAY=SU\nEXDATE;TZID=Europe/Madrid:20261213T140000\nSUMMARY:Comida con mis padres',
      // El 20 de diciembre ese domingo pasó a cena, con otro título.
      'UID:padres@google.com\nRECURRENCE-ID;TZID=Europe/Madrid:20261220T140000\nDTSTART;TZID=Europe/Madrid:20261220T210000\nDTEND;TZID=Europe/Madrid:20261220T230000\nSUMMARY:Cena de Navidad con mis padres'
    );
    assert.deepEqual(resumen(citasEnFranjas(ics, { ...OPCIONES, hasta: '2027-01-01' })), [
      '2026-12-06 comida Comida con mis padres',
      // el 13 no (EXDATE)
      '2026-12-20 cena Cena de Navidad con mis padres',
      '2026-12-27 comida Comida con mis padres',
    ]);
  });

  it('una regla sin fin no se recorre para siempre: se para al pasar "hasta"', () => {
    const ics = calendario('UID:diario@google.com\nDTSTART;TZID=Europe/Madrid:20000103T133000\nDTEND;TZID=Europe/Madrid:20000103T143000\nRRULE:FREQ=DAILY\nSUMMARY:Comedor');
    const citas = citasEnFranjas(ics, { ...OPCIONES, hasta: '2026-12-03' });
    assert.deepEqual(resumen(citas), ['2026-11-30 comida Comedor', '2026-12-01 comida Comedor', '2026-12-02 comida Comedor']);
  });

  it('los cancelados no cuentan, y si dos caen en el mismo hueco gana el que empieza antes', () => {
    const ics = calendario(
      'UID:anulada@google.com\nSTATUS:CANCELLED\nDTSTART;TZID=Europe/Madrid:20261207T140000\nDTEND;TZID=Europe/Madrid:20261207T150000\nSUMMARY:Anulada',
      'UID:segunda@google.com\nDTSTART;TZID=Europe/Madrid:20261208T150000\nDTEND;TZID=Europe/Madrid:20261208T160000\nSUMMARY:Segunda',
      'UID:primera@google.com\nDTSTART;TZID=Europe/Madrid:20261208T133000\nDTEND;TZID=Europe/Madrid:20261208T150000\nSUMMARY:Primera'
    );
    assert.deepEqual(resumen(citasEnFranjas(ics, OPCIONES)), ['2026-12-08 comida Primera']);
  });

  it('un viaje de varios días llena la comida y la cena de cada día', () => {
    const ics = calendario('UID:viaje@google.com\nDTSTART;TZID=Europe/Madrid:20261211T180000\nDTEND;TZID=Europe/Madrid:20261213T120000\nSUMMARY:Viaje a Sevilla');
    assert.deepEqual(resumen(citasEnFranjas(ics, OPCIONES)), [
      '2026-12-11 cena Viaje a Sevilla',
      '2026-12-12 comida Viaje a Sevilla',
      '2026-12-12 cena Viaje a Sevilla',
    ]);
  });

  it('solo mira entre "desde" y "hasta"', () => {
    const ics = calendario(
      'UID:antes@google.com\nDTSTART;TZID=Europe/Madrid:20261129T140000\nDTEND;TZID=Europe/Madrid:20261129T150000\nSUMMARY:Antes',
      'UID:despues@google.com\nDTSTART;TZID=Europe/Madrid:20270125T140000\nDTEND;TZID=Europe/Madrid:20270125T150000\nSUMMARY:Después'
    );
    assert.deepEqual(citasEnFranjas(ics, OPCIONES), []);
  });

  it('el título va limpio y recortado a 80; sin título, "Cita"', () => {
    const largo = 'Comida '.repeat(20);
    const ics = calendario(
      `UID:largo@google.com\nDTSTART;TZID=Europe/Madrid:20261214T140000\nDTEND;TZID=Europe/Madrid:20261214T150000\nSUMMARY:${largo}`,
      'UID:vacio@google.com\nDTSTART;TZID=Europe/Madrid:20261215T140000\nDTEND;TZID=Europe/Madrid:20261215T150000'
    );
    const [uno, dos] = citasEnFranjas(ics, OPCIONES);
    assert.equal(uno.titulo.length, 80);
    assert.ok(uno.titulo.endsWith('…'));
    assert.equal(dos.titulo, 'Cita');
  });

  it('el VTIMEZONE de un calendario no cambia las horas del de otra casa (revisión de seguridad)', () => {
    // Una casa manda una "Europe/Madrid" falsa, a +05:00...
    const falsa = `BEGIN:VTIMEZONE
TZID:Europe/Madrid
BEGIN:STANDARD
TZOFFSETFROM:+0500
TZOFFSETTO:+0500
TZNAME:X
DTSTART:19700101T000000
END:STANDARD
END:VTIMEZONE`;
    const evento = `BEGIN:VEVENT
UID:a@prueba
DTSTART;TZID=Europe/Madrid:20261203T140000
DTEND;TZID=Europe/Madrid:20261203T150000
SUMMARY:Comida
END:VEVENT`;
    citasEnFranjas(`BEGIN:VCALENDAR
VERSION:2.0
${falsa}
${evento}
END:VCALENDAR`, OPCIONES);
    // ...y otra, sin VTIMEZONE: sus 14:00 siguen siendo las 14:00 de la casa.
    const otra = citasEnFranjas(`BEGIN:VCALENDAR
VERSION:2.0
${evento}
END:VCALENDAR`, OPCIONES);
    assert.deepEqual(resumen(otra), ['2026-12-03 comida Comida']);
  });

  it('un calendario que haría trabajar demasiado al servidor da DEMASIADO_GRANDE (revisión de seguridad)', () => {
    // Seis eventos que se repiten cada minuto desde el año 2000.
    const eventos = Array.from({ length: 6 }, (_, i) => `UID:m${i}@prueba
DTSTART:20000101T000000Z
DTEND:20000101T000100Z
RRULE:FREQ=MINUTELY
SUMMARY:x`);
    const inicio = Date.now();
    assert.throws(() => citasEnFranjas(calendario(...eventos), OPCIONES), { codigo: 'DEMASIADO_GRANDE' });
    assert.ok(Date.now() - inicio < 1500, 'tarda demasiado');
  });

  it('lo que no es un calendario da NO_ES_CALENDARIO', () => {
    assert.throws(() => citasEnFranjas('<html>Iniciar sesión</html>', OPCIONES), { codigo: 'NO_ES_CALENDARIO' });
    assert.throws(() => citasEnFranjas('BEGIN:VCARD\nVERSION:3.0\nEND:VCARD', OPCIONES), { codigo: 'NO_ES_CALENDARIO' });
  });
});
