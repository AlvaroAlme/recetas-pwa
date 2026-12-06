/**
 * @file Pruebas del avatar (D-52) tal como lo usa la app: blobatar 2.7.0 con
 * nuestras semillas (32 cifras hexadecimales). El componente del navegador
 * (web/js/componentes/avatar.js) usa el DOM y no se prueba aquí; lo que sí
 * pruebo es lo que le llega de blobatar.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { blobatar } from 'blobatar';
import { _parts } from 'blobatar/internal';
import { happy, idle, sad, thinking } from 'blobatar/expression';
import { FONDOS_AVATAR, esBlobOscuro, fondoAvatar } from '../../compartido/fondoAvatar.js';

/**
 * Las mismas opciones que crearAvatar() y crearAvatarVivo(). Sin el círculo
 * de blobatar desde D-76: el fondo lo pone el CSS de .avatar.
 */
const QUIETO = {};
const VIVO = { animate: 'always' };

const SEMILLAS = Array.from({ length: 500 }, () => randomBytes(16).toString('hex'));

describe('blobatar con nuestras semillas', () => {
  it('la versión está fija en package.json (sin ^ ni ~)', () => {
    const paquete = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    assert.equal(paquete.dependencies.blobatar, '2.7.0');
  });

  it('esta semilla da siempre este dibujo: si cambia, cambian los avatares de todo el mundo', () => {
    // Pasaría al subir de versión mayor de blobatar (o al cambiar las
    // opciones). Solo se toca a propósito, avisando en D-52. Tocado en D-76
    // al quitar el círculo: el blob y los ojos son los mismos.
    const svg = blobatar('00000000000000000000000000000000', QUIETO);
    assert.equal(createHash('sha256').update(svg).digest('hex'), 'd32c6d34e1052f6fa40114b8bde2162905ab86b6004286c36392db5bd5f16b3a');
  });

  it('sin el círculo, el dibujo de cada semilla es el mismo que con él (D-76)', () => {
    for (const semilla of SEMILLAS.slice(0, 100)) {
      const conCirculo = _parts(semilla, { ...VIVO, background: 'circle' });
      const sinCirculo = _parts(semilla, VIVO);
      assert.equal(sinCirculo.bg, undefined);
      assert.equal(sinCirculo.inner, conCirculo.inner);
      assert.deepEqual(sinCirculo.vars, conCirculo.vars);
    }
  });

  it('la misma semilla da el mismo dibujo, y semillas distintas casi siempre dibujos distintos', () => {
    assert.equal(blobatar(SEMILLAS[0], QUIETO), blobatar(SEMILLAS[0], QUIETO));
    const distintos = new Set(SEMILLAS.map((semilla) => blobatar(semilla, QUIETO)));
    assert.ok(distintos.size > 495, `solo ${distintos.size} distintos de ${SEMILLAS.length}`);
  });

  it('el quieto es un SVG sin estilos, scripts ni enlaces (va en un <img> data:)', () => {
    for (const semilla of SEMILLAS.slice(0, 100)) {
      const svg = blobatar(semilla, QUIETO);
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 100 100">/);
      assert.doesNotMatch(svg, /style=|<script|\son\w+=|href|<foreignObject/i);
    }
  });

  it('el vivo solo trae estilos de su animación, que aplico con el CSSOM', () => {
    for (const semilla of SEMILLAS.slice(0, 100)) {
      const partes = _parts(semilla, VIVO);
      assert.equal(partes.cls, 'mo-root mo-always');
      assert.ok(Object.keys(partes.vars).every((variable) => variable.startsWith('--mo-')));
      assert.doesNotMatch(partes.inner, /<script|\son\w+=|href|<foreignObject/i);
      // Los style="…" de los ojos: solo variables --mo-… y transform-origin.
      for (const [, estilo] of partes.inner.matchAll(/ style="([^"]*)"/g)) {
        for (const declaracion of estilo.split(';').filter(Boolean)) {
          assert.match(declaracion, /^(--mo-[\w-]+|transform-origin):/);
        }
      }
    }
  });
});

describe('el fondo del avatar: mostaza o cielo (D-76)', () => {
  it('el color del cuerpo es el primer fill="#rrggbb", en el vivo y en el quieto', () => {
    for (const semilla of SEMILLAS) {
      const vivo = _parts(semilla, VIVO).inner.match(/fill="(#[0-9a-f]{6})"/i)?.[1];
      const quieto = blobatar(semilla, QUIETO).match(/fill="(#[0-9a-f]{6})"/i)?.[1];
      assert.ok(vivo, `sin color en ${semilla}`);
      assert.equal(quieto, vivo);
    }
  });

  it('un blob como la mostaza va sobre cielo, y uno como el cielo, sobre mostaza', () => {
    assert.equal(fondoAvatar('#f5d38f'), 'cielo');
    assert.equal(fondoAvatar('#808000'), 'cielo'); // oliva, como el de Lucía
    assert.equal(fondoAvatar('#8fb3c9'), 'mostaza');
    assert.equal(fondoAvatar('#ff9fd6'), 'mostaza'); // rosa
  });

  it('si el color no se entiende, mostaza', () => {
    assert.equal(fondoAvatar(''), 'mostaza');
    assert.equal(fondoAvatar('red'), 'mostaza');
    assert.equal(fondoAvatar('#abc'), 'mostaza');
  });

  it('sale de todo: con nuestras semillas, unos van sobre cielo y otros sobre mostaza', () => {
    const cuantos = { mostaza: 0, cielo: 0 };
    for (const semilla of SEMILLAS) cuantos[fondoAvatar(_parts(semilla, VIVO).inner.match(/fill="(#[0-9a-f]{6})"/i)[1])]++;
    assert.ok(cuantos.cielo > SEMILLAS.length * 0.2 && cuantos.mostaza > SEMILLAS.length * 0.4, JSON.stringify(cuantos));
  });

  it('los blobs muy oscuros (en modo oscuro, sobre arena) son pocos, y los claros no lo son', () => {
    assert.equal(esBlobOscuro('#1f3a2e'), true); // verde botella
    assert.equal(esBlobOscuro('#3b2a20'), true); // marrón oscuro
    assert.equal(esBlobOscuro('#00bec7'), false);
    assert.equal(esBlobOscuro('#f5d38f'), false);
    assert.equal(esBlobOscuro('no'), false);
    const oscuros = SEMILLAS.filter((semilla) => esBlobOscuro(_parts(semilla, VIVO).inner.match(/fill="(#[0-9a-f]{6})"/i)[1]));
    assert.ok(oscuros.length > 0 && oscuros.length < SEMILLAS.length * 0.15, `${oscuros.length} oscuros`);
  });

  it('los dos fondos son los de tokens.css (--color-dibujo y --color-avatar-2, en claro)', () => {
    const tokens = readFileSync(new URL('../../web/css/tokens.css', import.meta.url), 'utf8');
    const primero = (nombre) => tokens.match(new RegExp(`${nombre}:\\s*(#[0-9a-f]{6})`, 'i'))[1].toLowerCase();
    assert.equal(primero('--color-dibujo'), FONDOS_AVATAR.mostaza);
    assert.equal(primero('--color-avatar-2'), FONDOS_AVATAR.cielo);
  });
});

describe('las expresiones del avatar (D-56)', () => {
  const SEMILLA = '00000000000000000000000000000000';
  const variables = (pose) => _parts(SEMILLA, { ...VIVO, expression: pose }).vars;

  it('idle es el avatar de siempre: sin variables de expresión ni la clase mo-expr', () => {
    const normal = _parts(SEMILLA, VIVO);
    const conIdle = _parts(SEMILLA, { ...VIVO, expression: idle });
    assert.deepEqual(conIdle.vars, normal.vars);
    assert.equal(conIdle.cls, normal.cls);
    assert.ok(!conIdle.cls.includes('mo-expr'));
  });

  it('una expresión no cambia el dibujo: solo variables y la clase mo-expr (así ponerExpresion no toca el SVG)', () => {
    const normal = _parts(SEMILLA, VIVO);
    for (const pose of [happy, sad, thinking]) {
      const partes = _parts(SEMILLA, { ...VIVO, expression: pose });
      assert.equal(partes.inner, normal.inner);
      assert.ok(partes.cls.split(' ').includes('mo-expr'));
      // Las variables de siempre siguen igual; la expresión solo añade.
      for (const [variable, valor] of Object.entries(normal.vars)) {
        if (!variable.startsWith('--mo-head') && !variable.startsWith('--mo-eye')) assert.equal(partes.vars[variable], valor);
      }
    }
  });

  it('cada expresión que uso trae sus variables de siempre (si cambian, cambian las caras: avisar en D-56)', () => {
    assert.equal(variables(happy)['--mo-esx'], '1.72');
    assert.equal(variables(happy)['--mo-bdy'], '-2.2');
    assert.ok('--mo-edy' in variables(sad));
    assert.ok('--mo-rock' in variables(thinking));
  });

  it('las variables son números o colores sencillos: nada que la CSP o setProperty no acepten', () => {
    for (const pose of [happy, sad, thinking]) {
      for (const [variable, valor] of Object.entries(variables(pose))) {
        assert.match(variable, /^--mo-[a-z0-9-]+$/);
        assert.match(String(valor), /^(-?[0-9.]+(ms|px)?|#[0-9a-f]{3,8})$/i);
      }
    }
  });
});
