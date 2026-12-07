/**
 * @file La última vista del Inventario: "Todo" o "Usar pronto", y lo que
 * está filtrado: las ubicaciones (solo en "Todo", D-61) y las categorías
 * (en las dos, D-65). Así, al guardar, mover o borrar un producto o un
 * tupper, vuelvo a la vista de la que venía y no a otra.
 *
 * Vive en memoria: si recargo la app, se olvida y vuelvo a "Todo" sin
 * filtro, donde lo último que entró sale arriba. Lo usa también Inicio
 * (P-32) para que sus cifras abran el inventario filtrado.
 */
import { CATEGORIAS_PRODUCTO, UBICACIONES } from '/compartido/constantes.js';

/**
 * @typedef {import('/compartido/constantes.js').Ubicacion} Ubicacion
 * @typedef {import('/compartido/constantes.js').Categoria} Categoria
 * @typedef {'todo' | 'pronto'} FiltroVista
 */

/** @type {{ ubicaciones: Ubicacion[], filtro: FiltroVista, categorias: Categoria[] } | null} */
let ultima = null;

/**
 * Apunto la vista que estoy viendo. La llama Inventario al abrirse y cada
 * vez que cambio de vista o de filtro.
 * @param {Ubicacion[]} ubicaciones Las del filtro; vacío = todas.
 * @param {FiltroVista} filtro
 * @param {Categoria[]} [categorias] Las del filtro; vacío = todas.
 */
export function recordarVistaInventario(ubicaciones, filtro, categorias = []) {
  ultima = { ubicaciones: [...ubicaciones], filtro, categorias: [...categorias] };
}

/**
 * La URL de una vista del Inventario (en /inventario desde la fase 15, D-62:
 * '/' es Inicio). Lo que es por defecto (Todo, sin filtro) no lo escribo:
 * '/inventario' es Todo, '/inventario?filtro=pronto' es "Usar pronto",
 * '/inventario?ubicacion=nevera&ubicacion=congelador' es Todo con dos
 * ubicaciones y '?categoria=carne' filtra por categoría (D-65). Desde D-79,
 * '?buscar=leche' es lo escrito en el buscador (eso no lo recuerdo: solo va
 * en la URL, para que siga puesto al volver de un producto con "Atrás").
 * @param {Ubicacion[]} ubicaciones
 * @param {FiltroVista} filtro
 * @param {Categoria[]} [categorias]
 * @param {string} [buscar]
 * @returns {string}
 */
export function urlInventario(ubicaciones, filtro, categorias = [], buscar = '') {
  const consulta = new URLSearchParams();
  for (const ubicacion of ubicaciones) consulta.append('ubicacion', ubicacion);
  for (const categoria of categorias) consulta.append('categoria', categoria);
  if (filtro !== 'todo') consulta.set('filtro', filtro);
  if (buscar.trim()) consulta.set('buscar', buscar);
  const texto = consulta.toString();
  return texto ? `/inventario?${texto}` : '/inventario';
}

/**
 * Las ubicaciones del filtro que vienen en la URL, sin repetir, sin las que
 * no existen y en el orden de siempre (Nevera, Despensa, Congelador).
 * @param {URLSearchParams} consulta
 * @returns {Ubicacion[]}
 */
export function leerUbicaciones(consulta) {
  const pedidas = consulta.getAll('ubicacion');
  return UBICACIONES.filter((ubicacion) => pedidas.includes(ubicacion));
}

/**
 * Lo mismo con las categorías (D-65), en el orden de CATEGORIAS_PRODUCTO.
 * @param {URLSearchParams} consulta
 * @returns {Categoria[]}
 */
export function leerCategorias(consulta) {
  const pedidas = consulta.getAll('categoria');
  return CATEGORIAS_PRODUCTO.filter((categoria) => pedidas.includes(categoria));
}

/**
 * A dónde vuelvo tras guardar, mover o borrar algo: a la misma vista. Si el
 * filtro ya no deja ver lo que acabo de tocar, lo abro lo justo para verlo:
 * le añado su ubicación, o su categoría (si la he cambiado). Un tupper no
 * tiene categoría: con un filtro de categoría no se vería, así que lo quito.
 * @param {Ubicacion} ubicacionDelProducto
 * @param {Categoria | null} [categoriaDelProducto] null en un tupper.
 * @returns {string}
 */
export function urlVuelta(ubicacionDelProducto, categoriaDelProducto = null) {
  if (!ultima) return '/inventario';
  const { ubicaciones, filtro, categorias } = ultima;
  const seVe = ubicaciones.length === 0 || ubicaciones.includes(ubicacionDelProducto);
  const conLaSuya = seVe
    ? ubicaciones
    : UBICACIONES.filter((ubicacion) => ubicaciones.includes(ubicacion) || ubicacion === ubicacionDelProducto);
  let conSuCategoria = categorias;
  if (categoriaDelProducto === null) conSuCategoria = [];
  else if (categorias.length > 0 && !categorias.includes(categoriaDelProducto)) {
    conSuCategoria = CATEGORIAS_PRODUCTO.filter((categoria) => categorias.includes(categoria) || categoria === categoriaDelProducto);
  }
  return urlInventario(conLaSuya, filtro, conSuCategoria);
}
