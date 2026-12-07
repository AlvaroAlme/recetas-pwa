/**
 * @file Las preferencias alimentarias (D-79): vegetariana, vegana, sin
 * gluten y sin lactosa, y qué lleva cada cosa que la app propone sin IA (los
 * ingredientes de las recetas típicas y los productos de las fiestas). Es una
 * tabla escrita a mano, como la temporada: sin IA y sin red, igual en el
 * navegador que en el servidor. Una prueba comprueba que no falta nada.
 *
 * Ante la duda, NO encaja: mejor dejar fuera algo apto que proponerle gluten
 * a una persona celíaca. Por eso el chorizo y la morcilla llevan gluten (y el
 * chorizo, lactosa): muchos de los que se venden los llevan. Aun así, la
 * pantalla pide mirar siempre la etiqueta.
 */
import { normalizar } from './texto.js';

/** Las preferencias que se pueden activar, en el orden en que salen. */
export const DIETAS = Object.freeze(['vegetariana', 'vegana', 'sin_gluten', 'sin_lactosa']);

/** @typedef {'vegetariana' | 'vegana' | 'sin_gluten' | 'sin_lactosa'} Dieta */

/** Cómo se llaman en Perfil. */
export const ETIQUETAS_DIETA = Object.freeze({
  vegetariana: 'Vegetariana',
  vegana: 'Vegana',
  sin_gluten: 'Sin gluten',
  sin_lactosa: 'Sin lactosa',
});

/**
 * Lo que puede llevar algo y que choca con alguna dieta. La manteca de
 * cerdo va aparte de la carne: "Lleva carne" en unos polvorones confundiría.
 * @typedef {'carne' | 'manteca' | 'pescado' | 'huevo' | 'lacteo' | 'miel' | 'gluten'} Lleva
 */

/** Qué no puede llevar cada dieta. La vegana ya incluye la vegetariana. */
const NO_PUEDE = Object.freeze({
  vegetariana: ['carne', 'manteca', 'pescado'],
  vegana: ['carne', 'manteca', 'pescado', 'huevo', 'lacteo', 'miel'],
  sin_gluten: ['gluten'],
  sin_lactosa: ['lacteo'],
});

/** En el orden en que lo digo ("Lleva huevo y lácteos"). */
const TEXTO_LLEVA = Object.freeze({
  carne: 'carne',
  manteca: 'manteca de cerdo',
  pescado: 'pescado',
  huevo: 'huevo',
  lacteo: 'lácteos',
  miel: 'miel',
  gluten: 'gluten',
});

/**
 * Qué lleva cada ingrediente de las recetas típicas (recetasTipicas.js) y
 * cada producto de las fiestas (MOMENTOS en temporada.js). Lo que no lleva
 * nada de la lista va con []. La fruta, la verdura y el pescado del
 * calendario no están: los decide su grupo (llevaProductoDeTemporada()).
 * @type {Readonly<Record<string, readonly Lleva[]>>}
 */
export const LLEVA = Object.freeze({
  // Ingredientes de las recetas típicas
  'Aceite de girasol': [],
  'Aceite de oliva': [],
  'Aceite de oliva virgen extra': [],
  Agua: [],
  'Agua de azahar': [],
  Ajos: [],
  Alcachofas: [],
  'Almendra laminada': [],
  'Almendra molida': [],
  'Almendras crudas': [],
  Azúcar: [],
  'Azúcar glas': [],
  'Bacalao desalado': ['pescado'],
  Besugo: ['pescado'],
  Calabacín: [],
  Calabaza: [],
  'Caldo de verduras': [],
  'Canela en rama': [],
  'Canela molida': [],
  Cardo: [],
  Castañas: [],
  Cebolla: [],
  Cebolleta: [],
  Chorizo: ['carne', 'gluten', 'lacteo'],
  'Col lombarda': [],
  Espinacas: [],
  'Espárragos trigueros': [],
  Fideos: ['gluten'],
  'Fruta escarchada': [],
  Garbanzos: [],
  Guisantes: [],
  Habas: [],
  Harina: ['gluten'],
  'Harina de fuerza': ['gluten'],
  Hierbabuena: [],
  'Hueso de jamón': ['carne'],
  Huevos: ['huevo'],
  'Jamón serrano': ['carne'],
  Leche: ['lacteo'],
  'Levadura fresca': [],
  Limón: [],
  Mantequilla: ['lacteo'],
  Manzanas: [],
  Matalahúva: [],
  Membrillos: [],
  Miel: ['miel'],
  Morcilla: ['carne', 'gluten'],
  'Morcillo de ternera': ['carne'],
  'Muslos de pollo': ['carne'],
  Naranja: [],
  'Nata para cocinar': ['lacteo'],
  Pan: ['gluten'],
  'Pan para torrijas': ['gluten'],
  Pasas: [],
  Patata: [],
  Patatas: [],
  Pepino: [],
  Perejil: [],
  'Pimentón dulce': [],
  Pimienta: [],
  'Pimiento rojo': [],
  'Pimiento verde': [],
  Piñones: [],
  Puerros: [],
  Repollo: [],
  Sal: [],
  Setas: [],
  Tocino: ['carne'],
  Tomate: [],
  Tomates: [],
  Vinagre: [],
  'Vino blanco': [],
  Zanahorias: [],
  // Productos de las fiestas
  Turrón: ['huevo', 'miel'],
  Polvorones: ['manteca', 'gluten'],
  Mazapán: ['huevo'],
  'Roscón de Reyes': ['huevo', 'lacteo', 'gluten'],
  'Mona de Pascua': ['huevo', 'lacteo', 'gluten'],
  'Bacalao en salazón': ['pescado'],
  'Buñuelos de viento': ['huevo', 'lacteo', 'gluten'],
  'Huesos de santo': ['huevo'],
  Panellets: ['huevo'],
  Boniatos: [],
});

/** La misma tabla, con los nombres normalizados (sin tildes ni mayúsculas). */
const LLEVA_NORMALIZADO = new Map(Object.entries(LLEVA).map(([nombre, lleva]) => [normalizar(nombre), lleva]));

/**
 * Qué lleva algo por su nombre, o undefined si no está en la tabla.
 * @param {string} nombre
 * @returns {readonly Lleva[] | undefined}
 */
export function queLleva(nombre) {
  return LLEVA_NORMALIZADO.get(normalizar(nombre));
}

/**
 * Qué lleva un producto de temporada: el pescado es pescado, la fruta y la
 * verdura no llevan nada, y lo de las fiestas sale de la tabla.
 * @param {string} nombre
 * @param {'fiesta' | 'fruta' | 'verdura' | 'pescado'} grupo
 * @returns {readonly Lleva[]}
 */
export function llevaProductoDeTemporada(nombre, grupo) {
  if (grupo === 'pescado') return ['pescado'];
  if (grupo === 'fruta' || grupo === 'verdura') return [];
  return queLleva(nombre) ?? [];
}

/**
 * Lo que choca con mis dietas, sin repetir y en el orden de TEXTO_LLEVA.
 * @param {Iterable<Lleva>} lleva
 * @param {readonly Dieta[]} dietas
 * @returns {Lleva[]} Vacío si encaja.
 */
export function choques(lleva, dietas) {
  const prohibido = new Set(dietas.flatMap((dieta) => NO_PUEDE[dieta] ?? []));
  const tiene = new Set(lleva);
  return /** @type {Lleva[]} */ (Object.keys(TEXTO_LLEVA)).filter((cosa) => prohibido.has(cosa) && tiene.has(cosa));
}

/**
 * Lo que choca en una receta: junto lo que lleva cada ingrediente (los que
 * no están en la tabla no cuentan: las recetas típicas están todas).
 * @param {{ ingredientes: readonly { nombre: string }[] }} receta
 * @param {readonly Dieta[]} dietas
 * @returns {Lleva[]}
 */
export function choquesReceta(receta, dietas) {
  return choques(
    receta.ingredientes.flatMap((ingrediente) => queLleva(ingrediente.nombre) ?? []),
    dietas
  );
}

/**
 * Los ingredientes de una receta que chocan ("Huevos", "Mantequilla"), para
 * el aviso de la receta abierta.
 * @param {{ ingredientes: readonly { nombre: string }[] }} receta
 * @param {readonly Dieta[]} dietas
 * @returns {string[]}
 */
export function ingredientesQueChocan(receta, dietas) {
  return receta.ingredientes
    .filter((ingrediente) => choques(queLleva(ingrediente.nombre) ?? [], dietas).length > 0)
    .map((ingrediente) => ingrediente.nombre);
}

/** "huevo y lácteos": la lista en español, con su "y". */
const LISTA = new Intl.ListFormat('es', { type: 'conjunction' });

/**
 * "Lleva huevo y lácteos": el motivo de que algo no encaje.
 * @param {readonly Lleva[]} cosas Las de choques().
 * @returns {string}
 */
export function textoChoques(cosas) {
  return `Lleva ${LISTA.format(cosas.map((cosa) => TEXTO_LLEVA[cosa]))}`;
}

/**
 * Mis dietas, para decirlas en una frase: "vegana y sin gluten". Si tengo
 * vegana, no repito vegetariana (ya la incluye).
 * @param {readonly Dieta[]} dietas
 * @returns {string} Vacío si no tengo ninguna.
 */
export function textoDietas(dietas) {
  const sinRepetir = dietas.includes('vegana') ? dietas.filter((dieta) => dieta !== 'vegetariana') : dietas;
  return LISTA.format(DIETAS.filter((dieta) => sinRepetir.includes(dieta)).map((dieta) => ETIQUETAS_DIETA[dieta].toLocaleLowerCase('es')));
}
