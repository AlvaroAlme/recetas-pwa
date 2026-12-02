/**
 * @file Pruebas de leerCambiosHogar() (PATCH /api/hogar): el nombre de la casa,
 * su zona horaria, la hora del aviso del plan y, desde la fase 20 (D-67), las
 * horas de comer; y de lo que llega para conectar el calendario.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { direccionPermitida, leerCambiosHogar, leerDireccionCalendario, leerForzar } from '../validacion/hogar.js';

describe('leerCambiosHogar()', () => {
  it('acepta el nombre (limpio), la zona o los dos; lo que no llega es null', () => {
    assert.deepEqual(leerCambiosHogar({ nombre: '  Piso de la calle Luna ' }), {
      nombre: 'Piso de la calle Luna',
      zonaHoraria: null,
      horaAvisoPlan: null,
      franjas: null,
    });
    assert.deepEqual(leerCambiosHogar({ zonaHoraria: 'Atlantic/Canary' }), {
      nombre: null,
      zonaHoraria: 'Atlantic/Canary',
      horaAvisoPlan: null,
      franjas: null,
    });
    assert.deepEqual(leerCambiosHogar({ nombre: 'Casa', zonaHoraria: 'Europe/Madrid' }), {
      nombre: 'Casa',
      zonaHoraria: 'Europe/Madrid',
      horaAvisoPlan: null,
      franjas: null,
    });
  });

  it('acepta la hora del aviso del plan (HH:MM) y rechaza las que no valen', () => {
    assert.deepEqual(leerCambiosHogar({ horaAvisoPlan: '21:30' }), { nombre: null, zonaHoraria: null, horaAvisoPlan: '21:30', franjas: null });
    assert.throws(() => leerCambiosHogar({ horaAvisoPlan: '25:00' }), (error) => error.estado === 400 && Boolean(error.campos.horaAvisoPlan));
    assert.throws(() => leerCambiosHogar({ horaAvisoPlan: '21:00:00' }), { estado: 400 });
  });

  it('rechaza un nombre vacío o de más de 80', () => {
    assert.throws(() => leerCambiosHogar({ nombre: '   ' }), { estado: 400 });
    assert.throws(() => leerCambiosHogar({ nombre: 'a'.repeat(81) }), { estado: 400 });
  });

  it('rechaza una zona que no existe', () => {
    assert.throws(() => leerCambiosHogar({ zonaHoraria: 'Europe/Narnia' }), { estado: 400 });
    assert.throws(() => leerCambiosHogar({ zonaHoraria: 3 }), { estado: 400 });
  });

  it('pide al menos un cambio', () => {
    assert.throws(() => leerCambiosHogar({}), { estado: 400 });
    assert.throws(() => leerCambiosHogar(null), { estado: 400 });
  });

  it('las horas de comer van las cuatro juntas, y cada franja de menos a más (D-67)', () => {
    const horas = { comidaDesde: '14:00', comidaHasta: '16:30', cenaDesde: '21:00', cenaHasta: '23:00' };
    assert.deepEqual(leerCambiosHogar(horas).franjas, horas);
    // Si falta una, todas cuentan como mal escritas que faltan.
    assert.throws(() => leerCambiosHogar({ comidaDesde: '14:00' }), (error) => error.estado === 400 && Boolean(error.campos.comidaHasta));
    assert.throws(
      () => leerCambiosHogar({ ...horas, comidaHasta: '13:00' }),
      (error) => error.campos.comidaHasta === 'Tiene que ser después de la hora de empezar.'
    );
    assert.throws(() => leerCambiosHogar({ ...horas, cenaDesde: '23:00' }), (error) => Boolean(error.campos.cenaHasta));
    assert.throws(() => leerCambiosHogar({ ...horas, cenaHasta: '24:00' }), { estado: 400 });
  });
});

describe('el calendario (D-67)', () => {
  const GOOGLE = 'https://calendar.google.com/calendar/ical/ana%40gmail.com/private-0123abcd/basic.ics';

  it('solo acepta la dirección iCal de Google Calendar, limpia', () => {
    assert.equal(leerDireccionCalendario({ direccion: `  ${GOOGLE} ` }), GOOGLE);
    for (const mala of [
      'http://calendar.google.com/calendar/ical/a/b/basic.ics',
      'https://calendar.google.com.otro.com/calendar/ical/a/b/basic.ics',
      'https://calendar.google.com:8443/calendar/ical/a/b/basic.ics',
      'https://calendar.google.com/calendar/ical/a/b/basic.ics?redireccion=1',
      'https://calendar.google.com/calendar/embed?src=ana',
      'https://169.254.169.254/latest/meta-data/',
      '',
      42,
    ]) {
      assert.throws(() => leerDireccionCalendario({ direccion: mala }), (error) => error.estado === 400 && Boolean(error.campos.direccion), String(mala));
    }
  });

  it('el origen de pruebas solo vale si me lo dan (en desarrollo) y con un .ics', () => {
    assert.equal(direccionPermitida(GOOGLE, null), true);
    assert.equal(direccionPermitida('http://127.0.0.1:8765/prueba.ics', null), false);
    assert.equal(direccionPermitida('http://127.0.0.1:8765/prueba.ics', 'http://127.0.0.1:8765'), true);
    assert.equal(direccionPermitida('http://127.0.0.1:8765/admin', 'http://127.0.0.1:8765'), false);
    assert.equal(direccionPermitida('http://127.0.0.1:9999/prueba.ics', 'http://127.0.0.1:8765'), false);
  });

  it('solo true de verdad fuerza la sincronización', () => {
    assert.equal(leerForzar({ forzar: true }), true);
    assert.equal(leerForzar({ forzar: 'true' }), false);
    assert.equal(leerForzar(undefined), false);
  });
});
