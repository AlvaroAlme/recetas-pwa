/**
 * @file Lo que está de temporada (fase 19, D-66): fruta, verdura y pescado
 * por meses, y los "momentos" del año (tres fiestas y las cuatro
 * estaciones), con sus productos y sus recetas típicas. Es una lista fija:
 * sin IA y sin red, así funciona igual en el navegador que en el servidor.
 *
 * Fuentes:
 * - Fruta: "Frutas de Temporada", Ministerio de Agricultura, Pesca y
 *   Alimentación (MAPA), 2017, NIPO 013170082. https://www.mapa.gob.es/es/
 *   alimentacion/temas/desperdicio/12calendario_frutas_completo_tcm30-623768.pdf
 * - Verdura: "Hortalizas de Temporada", MAPA, 2017, depósito legal
 *   M338702017. https://www.mapa.gob.es/es/alimentacion/temas/desperdicio/
 *   11calendario_verduras_completo_tcm30-623767.pdf
 * - Pescado: no hay un calendario oficial. Me quedo con los pescados que
 *   salen el MISMO mes en estos dos (el autor lo eligió así, D-66):
 *   "Seasonal Fish: Month-by-Month Calendar in Spain", Bacalalo (Mercat del
 *   Ninot, Barcelona), abril de 2026, https://bacalalo.com/en/blogs/bacalao/
 *   pescado-de-temporada-calendario-mes; y "Cuáles son los pescados de
 *   temporada que puedes comer en cada mes del año", Casacochecurro.com,
 *   2021, revisado en 2023, https://www.casacochecurro.com/cuales-son-los-
 *   pescados-de-temporada-que-puedes-comer-en-cada-mes-del-ano.html
 * - Los productos de cada fiesta no salen de ninguna fuente: son los dulces
 *   de siempre en España.
 */
import { MESES, diasEntre } from './plan.js';
import { sumarDias } from './fechas.js';
import { RECETAS_TIPICAS } from './recetasTipicas.js';

/**
 * Días antes del día de la fiesta en que empieza a salir (D-66): da tiempo a
 * comprar sin que el turrón aparezca en noviembre.
 */
export const DIAS_ANTES_FIESTA = 21;

/**
 * Cada producto con sus 12 meses, de enero a diciembre, tal como los pintan
 * los calendarios del MAPA: "X" es mayor nivel de comercialización (el punto
 * rojo o verde oscuro), "x" es menor (el punto naranja o verde claro) y "."
 * que no sale. Así lo puedo comparar de un vistazo con el PDF.
 *
 * Solo cuento como "de temporada" los meses con "X". Y lo que tiene "X" los
 * doce meses (el tomate, el plátano...) no es de temporada: se vende igual
 * todo el año, y decir en diciembre "tomate de temporada" sería mentir.
 * @type {Readonly<Record<string, string>>}
 */
export const CALENDARIO_FRUTA = Object.freeze({
  Aguacate: 'XXXXx....xXX',
  Albaricoque: '...xXXXXx...',
  Breva: '.....XX.....',
  Caqui: 'x.......xXXX',
  Cereza: '...xXXXx....',
  Chirimoya: 'x.......xXXX',
  Ciruela: '....xXXXx...',
  Frambuesa: 'XXXX.....XXX',
  Fresa: 'XXXXX.......',
  Granada: '........xXX.',
  Higo: '.....xXXXx..',
  Kiwi: 'XXXx....xXXX',
  Limón: 'XXXXXx...xXX',
  Mandarina: 'XXXXx...xXXX',
  Mango: '......xXXXX.',
  Manzana: 'XXXx....XXXX',
  Melocotón: '...xXXXXXx..',
  Melón: '....xXXXx...',
  Membrillo: '......xXXx..',
  Naranja: 'XXXXXx...xXX',
  Nectarina: '...xXXXXXx..',
  Níspero: '..xXXx......',
  Paraguaya: '....xXXX....',
  Pera: 'XXXx.xXXXXXX',
  Plátano: 'XXXXXXXXXXXX',
  Pomelo: 'XXXXx.....xX',
  Sandía: '....xXXXx...',
  Uva: '.......xXXXX',
});

/** Igual que CALENDARIO_FRUTA, con las hortalizas del otro PDF del MAPA. */
export const CALENDARIO_VERDURA = Object.freeze({
  Acelga: 'XXXXXxxXXXXX',
  Ajo: 'XXXXXXXXXXXX',
  Alcachofa: 'XXXXXx...xxX',
  Apio: 'XXXx......XX',
  Berenjena: 'XXXXXXXXXXXX',
  Brócoli: 'XXXXXX..xXXX',
  Calabacín: 'XXXXXXXXXXXX',
  Calabaza: 'XXXxxxxxXXXX',
  Cardo: 'Xx.......xxX',
  Cebolla: 'XXXXXXXXXXXX',
  'Col lombarda': 'XXx......XXX',
  Coliflor: 'XXXXxx..XXXX',
  Endibia: 'x.......XXXx',
  Escarola: 'XXXXxx...XXX',
  'Espárrago verde': '..XXXX..X...',
  Espinaca: 'XXXXXX..xXXX',
  Guisante: 'xxxxXXx.....',
  Haba: 'XXXXXx....x.',
  'Judía verde': '......xXXXxx',
  Lechuga: 'XXXXXXXXXXXX',
  Nabo: 'xxxxxxxxxXXX',
  Pepino: 'XXXXXXXXXXXX',
  Pimiento: 'XXXXXXXXXXXX',
  Puerro: 'XXXXXXXXXXXX',
  Rábano: 'XXXXXXXXXXXX',
  Remolacha: '......xXXXxx',
  Repollo: 'XXXxxxxxXXXX',
  Tomate: 'XXXXXXXXXXXX',
  Zanahoria: 'XXXXXXXXXXXX',
});

/**
 * El pescado de cada mes (de enero a diciembre): solo los que salen ese mes
 * en las dos fuentes. En noviembre no coinciden en ninguno, y prefiero no
 * enseñar nada a enseñar algo que solo dice una de ellas.
 * @type {readonly (readonly string[])[]}
 */
export const PESCADO_POR_MES = Object.freeze([
  ['Besugo', 'Bacalao'],
  ['Bacalao', 'Lubina'],
  ['Bacaladilla', 'Mero', 'Caballa'],
  ['Boquerón', 'Sardina', 'Atún rojo'],
  ['Sardina', 'Pez espada', 'Jurel'],
  ['Sardina', 'Bonito'],
  ['Sardina', 'Merluza', 'Bonito'],
  ['Sardina', 'Pez espada', 'Palometa'],
  ['Dorada', 'Jurel'],
  ['Dorada', 'Salmonete'],
  [],
  ['Besugo', 'Bacalao', 'Lubina'],
].map((pescados) => Object.freeze(pescados)));

/**
 * @typedef {'navidad' | 'semana_santa' | 'todos_los_santos' | 'primavera' | 'verano' | 'otono' | 'invierno'} ClaveMomento
 *
 * @typedef {Object} DatosMomento
 * @property {string} nombre Lo que sale en la tarjeta ("Navidad y Reyes").
 * @property {string} corto Para "Navidad en 9 días".
 * @property {boolean} fiesta
 * @property {readonly string[]} productos Los de la fiesta (dulces...); las estaciones, ninguno.
 * @property {readonly string[]} recetas Las claves de RECETAS_TIPICAS, en el orden en que salen.
 */

/** @type {Readonly<Record<ClaveMomento, DatosMomento>>} */
export const MOMENTOS = Object.freeze({
  navidad: {
    nombre: 'Navidad y Reyes',
    corto: 'Navidad',
    fiesta: true,
    productos: ['Turrón', 'Polvorones', 'Mazapán', 'Roscón de Reyes'],
    recetas: ['roscon-de-reyes', 'lombarda-con-manzana', 'besugo-al-horno', 'cardo-con-almendras'],
  },
  semana_santa: {
    nombre: 'Semana Santa',
    corto: 'Semana Santa',
    fiesta: true,
    productos: ['Pan para torrijas', 'Mona de Pascua', 'Bacalao en salazón', 'Garbanzos'],
    recetas: ['torrijas', 'potaje-de-vigilia', 'pestinos'],
  },
  todos_los_santos: {
    nombre: 'Todos los Santos',
    corto: 'Todos los Santos',
    fiesta: true,
    productos: ['Buñuelos de viento', 'Huesos de santo', 'Panellets', 'Castañas', 'Boniatos'],
    recetas: ['bunuelos-de-viento', 'panellets', 'castanas-asadas'],
  },
  primavera: {
    nombre: 'Primavera',
    corto: 'Primavera',
    fiesta: false,
    productos: [],
    recetas: ['habas-con-jamon', 'esparragos-trigueros-a-la-plancha', 'crema-de-guisantes'],
  },
  verano: {
    nombre: 'Verano',
    corto: 'Verano',
    fiesta: false,
    productos: [],
    recetas: ['gazpacho-andaluz', 'salmorejo', 'pisto-manchego'],
  },
  otono: {
    nombre: 'Otoño',
    corto: 'Otoño',
    fiesta: false,
    productos: [],
    recetas: ['revuelto-de-setas', 'crema-de-calabaza', 'membrillo-casero'],
  },
  invierno: {
    nombre: 'Invierno',
    corto: 'Invierno',
    fiesta: false,
    productos: [],
    recetas: ['cocido-madrileno', 'alcachofas-con-jamon', 'crema-de-puerros'],
  },
});

/**
 * La fecha del domingo de Pascua de un año, con el algoritmo "anónimo
 * gregoriano" (Meeus/Jones/Butcher): solo sumas, restas y divisiones
 * enteras, sin tablas ni librerías. Pascua es el primer domingo después de
 * la primera luna llena que cae en el equinoccio de primavera o después.
 *
 * No hace falta entender la astronomía de cada línea: lo importante es que
 * las pruebas comparan con años que conozco.
 * @param {number} anio De 1583 en adelante (el calendario gregoriano).
 * @returns {string} AAAA-MM-DD
 */
export function fechaDePascua(anio) {
  const a = anio % 19; // en qué año del ciclo de 19 años de la luna estoy
  const b = Math.floor(anio / 100); // el siglo
  const c = anio % 100; // el año dentro del siglo
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30; // días desde el equinoccio hasta la luna llena
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7; // días hasta el domingo siguiente
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31); // 3 (marzo) o 4 (abril)
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/**
 * @typedef {Object} Momento
 * @property {ClaveMomento} clave
 * @property {string} nombre
 * @property {boolean} fiesta
 * @property {number | null} dias Los que faltan para el día de la fiesta (0 si ya ha llegado); null en una estación.
 */

/**
 * El momento de una fecha: la fiesta si estoy dentro de sus días y, si no,
 * la estación. El "día de la fiesta" es Navidad (25 de diciembre), el
 * Domingo de Ramos (cuando empieza Semana Santa) y el 1 de noviembre; cada
 * una sale DIAS_ANTES_FIESTA días antes y dura hasta que acaba: Navidad
 * hasta Reyes (6 de enero) y Semana Santa hasta el domingo de Pascua.
 * Las fiestas no se pisan entre sí.
 * @param {string} fecha AAAA-MM-DD
 * @returns {Momento}
 */
export function momentoDe(fecha) {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));

  // Las fechas AAAA-MM-DD se pueden comparar como texto: "2026-12-04" < "2026-12-25".
  const navidad = `${anio}-12-25`;
  if (fecha >= sumarDias(navidad, -DIAS_ANTES_FIESTA) || fecha <= `${anio}-01-06`) {
    return conDias('navidad', fecha, fecha <= `${anio}-01-06` ? fecha : navidad);
  }

  const pascua = fechaDePascua(anio);
  const ramos = sumarDias(pascua, -7);
  if (fecha >= sumarDias(ramos, -DIAS_ANTES_FIESTA) && fecha <= pascua) {
    return conDias('semana_santa', fecha, ramos);
  }

  const santos = `${anio}-11-01`;
  if (fecha >= sumarDias(santos, -DIAS_ANTES_FIESTA) && fecha <= santos) {
    return conDias('todos_los_santos', fecha, santos);
  }

  /** @type {ClaveMomento} */
  let estacion = 'invierno';
  if (mes >= 3 && mes <= 5) estacion = 'primavera';
  else if (mes >= 6 && mes <= 8) estacion = 'verano';
  else if (mes >= 9 && mes <= 11) estacion = 'otono';
  return { clave: estacion, nombre: MOMENTOS[estacion].nombre, fiesta: false, dias: null };
}

/**
 * @param {ClaveMomento} clave
 * @param {string} fecha
 * @param {string} dia El día de la fiesta.
 * @returns {Momento}
 */
function conDias(clave, fecha, dia) {
  return { clave, nombre: MOMENTOS[clave].nombre, fiesta: true, dias: Math.max(0, diasEntre(fecha, dia)) };
}

/**
 * Lo que dice Temporada (P-33) debajo del título: "Diciembre · Navidad en 9
 * días" mientras falta para la fiesta, "Navidad y Reyes" cuando ya ha
 * llegado y, en una estación, "Otoño · noviembre".
 * @param {string} fecha AAAA-MM-DD
 * @returns {string}
 */
export function textoCuando(fecha) {
  const momento = momentoDe(fecha);
  const mes = MESES[Number(fecha.slice(5, 7)) - 1];
  if (!momento.fiesta) return `${momento.nombre} · ${mes}`;
  if (momento.dias === 0) return momento.nombre;
  const cuando = momento.dias === 1 ? 'mañana' : `en ${momento.dias} días`;
  return `${mes[0].toUpperCase()}${mes.slice(1)} · ${MOMENTOS[momento.clave].corto} ${cuando}`;
}

/**
 * Los nombres de un calendario que están de temporada en un mes: con "X" ese
 * mes y sin "X" los doce (lo de todo el año no cuenta).
 * @param {Readonly<Record<string, string>>} calendario
 * @param {number} mes De 1 a 12.
 * @returns {string[]}
 */
function deTemporada(calendario, mes) {
  return Object.entries(calendario)
    .filter(([, meses]) => meses[mes - 1] === 'X' && meses !== 'XXXXXXXXXXXX')
    .map(([nombre]) => nombre);
}

/**
 * @typedef {Object} ProductosTemporada
 * @property {Momento} momento
 * @property {string[]} fiesta Los de la fiesta (vacío en una estación).
 * @property {string[]} fruta
 * @property {string[]} verdura
 * @property {string[]} pescado
 */

/**
 * Todo lo que está de temporada en una fecha, por grupos y en el orden de
 * P-34: lo de la fiesta, fruta, verdura y pescado.
 * @param {string} fecha AAAA-MM-DD
 * @returns {ProductosTemporada}
 */
export function productosDeTemporada(fecha) {
  const mes = Number(fecha.slice(5, 7));
  const momento = momentoDe(fecha);
  return {
    momento,
    fiesta: [...MOMENTOS[momento.clave].productos],
    fruta: deTemporada(CALENDARIO_FRUTA, mes),
    verdura: deTemporada(CALENDARIO_VERDURA, mes),
    pescado: [...PESCADO_POR_MES[mes - 1]],
  };
}

/** "tomate, cebolla y ajo": une una lista como se dice en español. */
const listaEnEspanol = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

/**
 * La inicial en minúscula, sin tocar el resto: "Roscón de Reyes" va en
 * mitad de una frase como "roscón de Reyes" (no "roscón de reyes").
 * @param {string} nombre
 */
function enMinuscula(nombre) {
  return nombre[0].toLocaleLowerCase('es') + nombre.slice(1);
}

/**
 * @param {string[]} nombres
 * @param {string} vacio Lo que digo si no hay ninguno.
 */
function lista(nombres, vacio) {
  return nombres.length > 0 ? listaEnEspanol.format(nombres.map(enMinuscula)) : vacio;
}

/**
 * Lo que le cuento al Ayudante de la temporada (paso 5, D-66). Va dentro
 * del bloque de la fecha de cada mensaje (bloqueFecha() en vistaChat.js) y
 * NO en las instrucciones, que no cambian nunca (D-51): así el modelo sabe
 * qué está de temporada sin perder la caché ni el razonamiento guardado.
 *
 * Primero la fiesta, si está cerca ("Navidad en 9 días: turrón…"); luego
 * lo del mes y las recetas típicas del momento. Unas 60 palabras.
 * @param {string} fecha AAAA-MM-DD
 * @returns {string}
 */
export function textoTemporada(fecha) {
  const { momento, fiesta, fruta, verdura, pescado } = productosDeTemporada(fecha);
  const datos = MOMENTOS[momento.clave];
  const partes = [];
  if (momento.fiesta) {
    const cuando = momento.dias === 0 ? `Es ${datos.nombre}` : `${datos.corto} ${momento.dias === 1 ? 'mañana' : `en ${momento.dias} días`}`;
    partes.push(`${cuando}: ${lista(fiesta, '')}.`);
  }
  const mes = MESES[Number(fecha.slice(5, 7)) - 1];
  partes.push(
    `De temporada en ${mes}: fruta: ${lista(fruta, 'ninguna')}; verdura: ${lista(verdura, 'ninguna')}; pescado: ${lista(pescado, 'ninguno este mes')}.`
  );
  partes.push(`Recetas típicas: ${lista(datos.recetas.map((clave) => RECETAS_TIPICAS[clave].nombre), 'ninguna')}.`);
  return partes.join(' ');
}
