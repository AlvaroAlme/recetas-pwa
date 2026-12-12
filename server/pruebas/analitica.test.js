/**
 * @file Pruebas de la decisión sobre las estadísticas (D-82,
 * compartido/analitica.js): que se lea bien lo guardado y que caduque a los
 * 24 meses.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decisionVigente, textoDecision } from '../../compartido/analitica.js';

const HOY = new Date('2026-12-12T10:00:00Z');

describe('decisionVigente', () => {
  it('sin nada guardado, hay que preguntar', () => {
    assert.equal(decisionVigente(null, HOY), null);
  });

  it('lee lo que guarda textoDecision', () => {
    assert.equal(decisionVigente(textoDecision('aceptada', HOY), HOY), 'aceptada');
    assert.equal(decisionVigente(textoDecision('rechazada', HOY), HOY), 'rechazada');
  });

  it('vale hasta justo antes de los 24 meses', () => {
    const guardado = textoDecision('aceptada', HOY);
    assert.equal(decisionVigente(guardado, new Date('2028-12-12T09:59:59Z')), 'aceptada');
    assert.equal(decisionVigente(guardado, new Date('2028-12-12T10:00:00Z')), null);
  });

  it('si está roto o tocado a mano, hay que preguntar', () => {
    assert.equal(decisionVigente('esto no es JSON', HOY), null);
    assert.equal(decisionVigente('"aceptada"', HOY), null);
    assert.equal(decisionVigente('{"decision":"quizas","fecha":"2026-12-12"}', HOY), null);
    assert.equal(decisionVigente('{"decision":"aceptada","fecha":"ayer"}', HOY), null);
    assert.equal(decisionVigente('{"decision":"aceptada"}', HOY), null);
  });
});
