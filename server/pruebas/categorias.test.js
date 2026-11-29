/**
 * @file Pruebas de compartido/categorias.js: categoriaPorNombre() (D-65), y
 * que la lista fija y la validación del producto llevan su categoría.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { categoriaPorNombre } from '../../compartido/categorias.js';
import { CATEGORIAS_PRODUCTO, ETIQUETAS_CATEGORIA } from '../../compartido/constantes.js';
import { ALIMENTOS_COMUNES, ALIMENTOS_POR_CATEGORIA } from '../../compartido/sugerencias.js';
import { validarProducto } from '../../compartido/validacion.js';

describe('CATEGORIAS_PRODUCTO', () => {
  it('son 10, cada una con su etiqueta, y "otros" la última', () => {
    assert.equal(CATEGORIAS_PRODUCTO.length, 10);
    for (const categoria of CATEGORIAS_PRODUCTO) assert.ok(ETIQUETAS_CATEGORIA[categoria], categoria);
    assert.equal(CATEGORIAS_PRODUCTO.at(-1), 'otros');
  });

  it('la lista fija solo usa categorías que existen y no repite nombres', () => {
    for (const categoria of Object.keys(ALIMENTOS_POR_CATEGORIA)) assert.ok(CATEGORIAS_PRODUCTO.includes(categoria), categoria);
    assert.equal(new Set(ALIMENTOS_COMUNES).size, ALIMENTOS_COMUNES.length);
  });
});

describe('categoriaPorNombre()', () => {
  it('cada nombre de la lista fija da su categoría', () => {
    for (const [categoria, nombres] of Object.entries(ALIMENTOS_POR_CATEGORIA)) {
      for (const nombre of nombres) assert.equal(categoriaPorNombre(nombre), categoria, nombre);
    }
  });

  it('el nombre entero de la lista manda sobre sus palabras: "Tomate frito" es Despensa', () => {
    assert.equal(categoriaPorNombre('Tomate frito'), 'despensa');
    assert.equal(categoriaPorNombre('Tomate'), 'verduras');
  });

  it('sin tildes, mayúsculas ni plurales: "ESPINACAS", "limones", "champiñón"', () => {
    assert.equal(categoriaPorNombre('ESPINACAS frescas'), 'verduras');
    assert.equal(categoriaPorNombre('limones'), 'fruta');
    assert.equal(categoriaPorNombre('Champiñón laminado'), 'verduras');
  });

  it('manda la primera palabra que conozco: "Yogur de fresa" es un yogur', () => {
    assert.equal(categoriaPorNombre('Yogur de fresa'), 'lacteos');
    assert.equal(categoriaPorNombre('Caldo de verduras'), 'despensa');
    assert.equal(categoriaPorNombre('Leche de coco'), 'lacteos');
  });

  it('los cortes genéricos no deciden: "Lomo de salmón" es pescado', () => {
    assert.equal(categoriaPorNombre('Lomo de salmón'), 'pescado');
    assert.equal(categoriaPorNombre('Filetes de pavo'), 'carne');
  });

  it('una palabra corta solo cuenta entera: "Salmón" no es "sal"', () => {
    assert.equal(categoriaPorNombre('Salmón ahumado'), 'pescado');
    assert.equal(categoriaPorNombre('Sal gorda'), 'despensa');
  });

  it('lo que no conozco es "otros"', () => {
    assert.equal(categoriaPorNombre('Bimbo integral'), 'otros');
    assert.equal(categoriaPorNombre('de'), 'otros');
  });
});

describe('validarProducto() con categoría (D-65)', () => {
  const BUENO = { nombre: 'Leche entera', cantidad: 1, unidad: 'l', ubicacion: 'nevera' };

  it('si llega una categoría válida, se queda con ella (la persona manda)', () => {
    assert.equal(validarProducto({ ...BUENO, categoria: 'otros' }).datos.categoria, 'otros');
  });

  it('si no llega, la saca del nombre: siempre hay una', () => {
    assert.equal(validarProducto(BUENO).datos.categoria, 'lacteos');
    assert.equal(validarProducto({ ...BUENO, nombre: 'Bimbo integral', unidad: 'unidades' }).datos.categoria, 'otros');
  });

  it('una categoría que no existe da su error', () => {
    assert.ok(validarProducto({ ...BUENO, categoria: 'Lácteos' }).errores.categoria);
    assert.ok(validarProducto({ ...BUENO, categoria: 7 }).errores.categoria);
  });
});
