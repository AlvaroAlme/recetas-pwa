/**
 * @file Pruebas de compartido/temporada.js y compartido/recetasTipicas.js
 * (fase 19, D-66): la fecha de Pascua, los momentos del año, lo que está de
 * temporada cada mes y que las recetas típicas se pueden guardar tal cual.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { categoriaPorNombre } from '../../compartido/categorias.js';
import { RECETAS_TIPICAS } from '../../compartido/recetasTipicas.js';
import {
  CALENDARIO_FRUTA,
  CALENDARIO_VERDURA,
  MOMENTOS,
  PESCADO_POR_MES,
  fechaDePascua,
  momentoDe,
  productosDeTemporada,
  textoCuando,
  textoTemporada,
} from '../../compartido/temporada.js';
import { validarReceta } from '../../compartido/validacion.js';

describe('fechaDePascua()', () => {
  it('da el domingo de Pascua de años que conozco', () => {
    assert.equal(fechaDePascua(2019), '2019-04-21');
    assert.equal(fechaDePascua(2024), '2024-03-31');
    assert.equal(fechaDePascua(2025), '2025-04-20');
    assert.equal(fechaDePascua(2026), '2026-04-05');
  });

  it('Semana Santa de 2027 y 2028 cae en su fecha', () => {
    assert.equal(fechaDePascua(2027), '2027-03-28');
    assert.equal(fechaDePascua(2028), '2028-04-16');
  });

  it('acierta en los extremos: lo más tarde (25 de abril) y lo más pronto (22 de marzo)', () => {
    assert.equal(fechaDePascua(2038), '2038-04-25');
    assert.equal(fechaDePascua(2285), '2285-03-22');
  });
});

describe('momentoDe()', () => {
  it('Navidad sale 21 días antes y dura hasta Reyes', () => {
    assert.equal(momentoDe('2026-12-03').clave, 'invierno');
    assert.deepEqual(momentoDe('2026-12-04'), { clave: 'navidad', nombre: 'Navidad y Reyes', fiesta: true, dias: 21 });
    assert.equal(momentoDe('2026-12-25').dias, 0);
    assert.deepEqual(momentoDe('2027-01-06'), { clave: 'navidad', nombre: 'Navidad y Reyes', fiesta: true, dias: 0 });
    assert.equal(momentoDe('2027-01-07').clave, 'invierno');
  });

  it('Semana Santa sale 21 días antes del Domingo de Ramos y acaba el domingo de Pascua', () => {
    // 2027: Ramos el 21 de marzo y Pascua el 28.
    assert.equal(momentoDe('2027-02-27').clave, 'invierno');
    assert.deepEqual(momentoDe('2027-02-28'), { clave: 'semana_santa', nombre: 'Semana Santa', fiesta: true, dias: 21 });
    assert.equal(momentoDe('2027-03-25').dias, 0);
    assert.equal(momentoDe('2027-03-28').clave, 'semana_santa');
    assert.equal(momentoDe('2027-03-29').clave, 'primavera');
    // 2028: Ramos el 9 de abril.
    assert.equal(momentoDe('2028-03-18').clave, 'primavera');
    assert.equal(momentoDe('2028-03-19').clave, 'semana_santa');
  });

  it('Todos los Santos, del 11 de octubre al 1 de noviembre', () => {
    assert.equal(momentoDe('2026-10-10').clave, 'otono');
    assert.equal(momentoDe('2026-10-11').clave, 'todos_los_santos');
    assert.equal(momentoDe('2026-11-01').dias, 0);
    assert.equal(momentoDe('2026-11-02').clave, 'otono');
  });

  it('el resto del año, la estación por meses', () => {
    assert.deepEqual(momentoDe('2026-11-30'), { clave: 'otono', nombre: 'Otoño', fiesta: false, dias: null });
    assert.equal(momentoDe('2027-02-15').clave, 'invierno');
    assert.equal(momentoDe('2027-05-20').clave, 'primavera');
    assert.equal(momentoDe('2027-07-15').clave, 'verano');
    assert.equal(momentoDe('2027-09-01').clave, 'otono');
  });
});

describe('textoCuando()', () => {
  it('cuenta los días que faltan para la fiesta', () => {
    assert.equal(textoCuando('2026-12-16'), 'Diciembre · Navidad en 9 días');
    assert.equal(textoCuando('2026-12-24'), 'Diciembre · Navidad mañana');
    assert.equal(textoCuando('2027-03-01'), 'Marzo · Semana Santa en 20 días');
  });

  it('el nombre solo cuando ya ha llegado, y la estación con el mes', () => {
    assert.equal(textoCuando('2026-12-30'), 'Navidad y Reyes');
    assert.equal(textoCuando('2026-11-30'), 'Otoño · noviembre');
  });
});

describe('los calendarios', () => {
  it('cada producto tiene 12 meses escritos con X, x o punto', () => {
    for (const [nombre, meses] of Object.entries({ ...CALENDARIO_FRUTA, ...CALENDARIO_VERDURA })) {
      assert.match(meses, /^[Xx.]{12}$/, nombre);
    }
    assert.equal(PESCADO_POR_MES.length, 12);
  });

  it('cada producto sale con el dibujo de su grupo (D-65)', () => {
    for (const nombre of Object.keys(CALENDARIO_FRUTA)) assert.equal(categoriaPorNombre(nombre), 'fruta', nombre);
    // El haba es una hortaliza para el MAPA, pero en Stockpot va con las legumbres (D-65).
    for (const nombre of Object.keys(CALENDARIO_VERDURA)) {
      assert.equal(categoriaPorNombre(nombre), nombre === 'Haba' ? 'legumbres' : 'verduras', nombre);
    }
    for (const nombre of PESCADO_POR_MES.flat()) assert.equal(categoriaPorNombre(nombre), 'pescado', nombre);
  });
});

describe('productosDeTemporada()', () => {
  it('en noviembre salen los de noviembre del MAPA, sin lo de todo el año', () => {
    const { momento, fiesta, fruta, verdura, pescado } = productosDeTemporada('2026-11-15');
    assert.equal(momento.clave, 'otono');
    assert.deepEqual(fiesta, []);
    assert.deepEqual(fruta, ['Aguacate', 'Caqui', 'Chirimoya', 'Frambuesa', 'Granada', 'Kiwi', 'Limón', 'Mandarina', 'Mango', 'Manzana', 'Naranja', 'Pera', 'Uva']);
    assert.deepEqual(verdura, ['Acelga', 'Apio', 'Brócoli', 'Calabaza', 'Col lombarda', 'Coliflor', 'Endibia', 'Escarola', 'Espinaca', 'Nabo', 'Repollo']);
    // Las dos fuentes de pescado no coinciden en ninguno en noviembre.
    assert.deepEqual(pescado, []);
  });

  it('lo que está los 12 meses (tomate, plátano) no cuenta como de temporada', () => {
    const { fruta, verdura } = productosDeTemporada('2027-07-15');
    assert.ok(!fruta.includes('Plátano'));
    assert.ok(!verdura.includes('Tomate'));
    assert.ok(fruta.includes('Sandía') && fruta.includes('Melocotón'));
  });

  it('en diciembre, desde el día 4, los dulces de Navidad', () => {
    assert.deepEqual(productosDeTemporada('2026-12-03').fiesta, []);
    const { fiesta, pescado } = productosDeTemporada('2026-12-10');
    assert.deepEqual(fiesta, ['Turrón', 'Polvorones', 'Mazapán', 'Roscón de Reyes']);
    assert.deepEqual(pescado, ['Besugo', 'Bacalao', 'Lubina']);
  });

  it('lo que devuelve es una copia: cambiarla no toca la lista fija', () => {
    productosDeTemporada('2026-12-10').fiesta.push('Otra cosa');
    assert.equal(MOMENTOS.navidad.productos.length, 4);
  });
});

describe('textoTemporada() (lo que sabe el Ayudante, paso 5)', () => {
  it('en una estación: lo del mes, "ninguno" si no hay pescado, y las recetas típicas', () => {
    assert.equal(
      textoTemporada('2026-11-15'),
      'De temporada en noviembre: fruta: aguacate, caqui, chirimoya, frambuesa, granada, kiwi, limón, mandarina, mango, manzana, naranja, pera y uva; ' +
        'verdura: acelga, apio, brócoli, calabaza, col lombarda, coliflor, endibia, escarola, espinaca, nabo y repollo; pescado: ninguno este mes. ' +
        'Recetas típicas: revuelto de setas, crema de calabaza y membrillo casero.'
    );
  });

  it('con una fiesta cerca, primero la fiesta, y "de Reyes" sigue con mayúscula', () => {
    const texto = textoTemporada('2026-12-16');
    assert.ok(texto.startsWith('Navidad en 9 días: turrón, polvorones, mazapán y roscón de Reyes. De temporada en diciembre:'), texto);
    assert.ok(texto.includes('pescado: besugo, bacalao y lubina.'), texto);
    assert.ok(textoTemporada('2026-12-24').startsWith('Navidad mañana:'));
    assert.ok(textoTemporada('2026-12-30').startsWith('Es Navidad y Reyes:'));
  });
});

describe('las recetas típicas', () => {
  it('cada momento tiene de 2 a 4, y todas existen', () => {
    for (const [clave, momento] of Object.entries(MOMENTOS)) {
      assert.ok(momento.recetas.length >= 2 && momento.recetas.length <= 4, clave);
      for (const receta of momento.recetas) assert.ok(RECETAS_TIPICAS[receta], receta);
    }
  });

  it('cada receta está en un solo momento, y no sobra ninguna', () => {
    const usadas = Object.values(MOMENTOS).flatMap((momento) => momento.recetas);
    assert.equal(new Set(usadas).size, usadas.length);
    assert.deepEqual([...usadas].sort(), Object.keys(RECETAS_TIPICAS).sort());
  });

  it('las claves valen para una URL y para el nombre de una foto', () => {
    for (const clave of Object.keys(RECETAS_TIPICAS)) assert.match(clave, /^[a-z0-9]+(-[a-z0-9]+)*$/, clave);
  });

  it('todas pasan validarReceta() sin cambiar nada (así se guardan tal cual)', () => {
    for (const [clave, receta] of Object.entries(RECETAS_TIPICAS)) {
      const resultado = validarReceta(receta);
      assert.ok(resultado.ok, `${clave}: ${JSON.stringify(resultado.errores)}`);
      assert.equal(resultado.datos.ingredientes.length, receta.ingredientes.length, clave);
      assert.equal(resultado.datos.pasos.length, receta.pasos.length, clave);
    }
  });
});
