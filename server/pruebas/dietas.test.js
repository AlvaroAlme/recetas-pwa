/**
 * @file Pruebas de compartido/dietas.js (D-79): que la tabla tiene todo lo
 * que la app propone sin IA, qué choca con cada dieta y cómo se dice.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DIETAS,
  choques,
  choquesReceta,
  ingredientesQueChocan,
  llevaProductoDeTemporada,
  queLleva,
  textoChoques,
  textoDietas,
} from '../../compartido/dietas.js';
import { RECETAS_TIPICAS } from '../../compartido/recetasTipicas.js';
import { MOMENTOS } from '../../compartido/temporada.js';
import { validarAlimentacion } from '../../compartido/validacion.js';

describe('La tabla de lo que lleva cada cosa', () => {
  it('tiene todos los ingredientes de las recetas típicas', () => {
    for (const [clave, receta] of Object.entries(RECETAS_TIPICAS)) {
      for (const { nombre } of receta.ingredientes) assert.ok(queLleva(nombre), `${clave}: falta «${nombre}»`);
    }
  });

  it('tiene todos los productos de las fiestas', () => {
    for (const momento of Object.values(MOMENTOS)) {
      for (const nombre of momento.productos) assert.ok(queLleva(nombre), `falta «${nombre}»`);
    }
  });

  it('busca sin mayúsculas ni tildes', () => {
    assert.deepEqual(queLleva('MANTEQUILLA'), ['lacteo']);
    assert.deepEqual(queLleva('turron'), ['huevo', 'miel']);
    assert.equal(queLleva('Kiwi'), undefined);
  });

  it('el pescado del calendario es pescado; la fruta y la verdura, nada', () => {
    assert.deepEqual(llevaProductoDeTemporada('Merluza', 'pescado'), ['pescado']);
    assert.deepEqual(llevaProductoDeTemporada('Mandarina', 'fruta'), []);
    assert.deepEqual(llevaProductoDeTemporada('Polvorones', 'fiesta'), ['manteca', 'gluten']);
  });
});

describe('choques()', () => {
  it('la vegana no admite huevo ni miel; la vegetariana, sí', () => {
    assert.deepEqual(choques(['huevo', 'miel'], ['vegana']), ['huevo', 'miel']);
    assert.deepEqual(choques(['huevo', 'miel'], ['vegetariana']), []);
  });

  it('sin lactosa no admite lácteos, y sin gluten, gluten', () => {
    assert.deepEqual(choques(['lacteo', 'gluten'], ['sin_lactosa']), ['lacteo']);
    assert.deepEqual(choques(['lacteo', 'gluten'], ['sin_gluten']), ['gluten']);
  });

  it('sin dietas, todo encaja', () => {
    assert.deepEqual(choques(['carne', 'gluten'], []), []);
  });

  it('en una receta junta lo de todos sus ingredientes, sin repetir', () => {
    const roscon = RECETAS_TIPICAS['roscon-de-reyes'];
    assert.deepEqual(choquesReceta(roscon, ['vegana', 'sin_gluten']), ['huevo', 'lacteo', 'gluten']);
    assert.deepEqual(choquesReceta(RECETAS_TIPICAS['gazpacho-andaluz'], ['vegana']), []);
    assert.deepEqual(ingredientesQueChocan(roscon, ['sin_lactosa']), ['Leche', 'Mantequilla']);
  });
});

describe('Cómo se dice', () => {
  it('textoChoques(): "Lleva huevo y lácteos"', () => {
    assert.equal(textoChoques(['huevo', 'lacteo']), 'Lleva huevo y lácteos');
    assert.equal(textoChoques(['manteca']), 'Lleva manteca de cerdo');
  });

  it('textoDietas(): en orden, y la vegana no repite la vegetariana', () => {
    assert.equal(textoDietas(['sin_gluten', 'vegana', 'vegetariana']), 'vegana y sin gluten');
    assert.equal(textoDietas([]), '');
  });
});

describe('validarAlimentacion()', () => {
  it('ordena y quita las repetidas', () => {
    assert.deepEqual(validarAlimentacion({ dietas: ['sin_lactosa', 'vegana', 'vegana'], ocultar: true }), {
      ok: true,
      datos: { dietas: ['vegana', 'sin_lactosa'], ocultar: true },
    });
    assert.deepEqual(validarAlimentacion({ dietas: [], ocultar: false }), { ok: true, datos: { dietas: [], ocultar: false } });
  });

  it('no acepta una dieta que no existe, ni sin "ocultar"', () => {
    assert.equal(validarAlimentacion({ dietas: ['paleo'], ocultar: false }).ok, false);
    assert.equal(validarAlimentacion({ dietas: 'vegana', ocultar: false }).ok, false);
    assert.deepEqual(Object.keys(validarAlimentacion({ dietas: [] }).errores), ['ocultar']);
    assert.equal(validarAlimentacion(null).ok, false);
    assert.equal(validarAlimentacion({ dietas: [...DIETAS, ...DIETAS], ocultar: false }).ok, false);
  });
});
