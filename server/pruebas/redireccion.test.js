/**
 * @file Pruebas de middlewares/redireccion.js con peticiones de mentira.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { crearRedireccion } from '../middlewares/redireccion.js';

/** Paso la petición por el middleware y devuelvo a dónde redirige. */
function redirigir(originalUrl) {
  let destino;
  crearRedireccion('https://stockpot.es')({ originalUrl }, {
    redirect(estado, url) { destino = { estado, url }; },
  });
  return destino;
}

describe('crearRedireccion()', () => {
  it('manda la misma ruta, con su consulta, al origen nuevo con un 301', () => {
    assert.deepEqual(redirigir('/inventario?buscar=leche'), { estado: 301, url: 'https://stockpot.es/inventario?buscar=leche' });
    assert.deepEqual(redirigir('/'), { estado: 301, url: 'https://stockpot.es/' });
  });

  it('no se deja llevar a otro sitio', () => {
    assert.equal(redirigir('http://malo.test/x').url, 'https://stockpot.es/');
    assert.equal(redirigir('//malo.test/x').url, 'https://stockpot.es//malo.test/x');
  });
});
