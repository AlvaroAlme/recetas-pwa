/**
 * @file Cuadrante por fechas (D-48, D-50), compartido por el navegador y el
 * servidor: semanas de lunes a domingo, su texto ("Semana del 23 al 29 de
 * noviembre"), el margen de un año, los nombres de los grupos y los huecos,
 * y el equilibrio de la semana frente a AESAN (sin IA).
 *
 * Todas las fechas van en ISO (AAAA-MM-DD). Las funciones no miran el reloj:
 * si necesitan "hoy", me lo pasan, porque el hoy del navegador y el de la
 * casa (en el servidor, con su zona horaria) no tienen por qué coincidir.
 */
import { DIAS_MARGEN_PLAN, GRUPOS_ALIMENTOS } from './constantes.js';
import { esFechaIso, sumarDias } from './fechas.js';

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Los meses en minúscula, como van en mitad de una frase (también los usa temporada.js). */
export const MESES = Object.freeze([
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]);

/** Cómo se lee cada grupo de alimentos (D-50). */
export const ETIQUETAS_GRUPO = Object.freeze({
  legumbres: 'Legumbres',
  pescado: 'Pescado',
  huevos: 'Huevos',
  carne_blanca: 'Carne blanca',
  carne_roja: 'Carne roja',
  verduras: 'Verduras',
  pasta_arroz: 'Pasta o arroz',
  otro: 'Otro',
});

/** Cómo se lee cada hueco del día. */
export const ETIQUETAS_TIPO = Object.freeze({
  comida: 'Comida',
  cena: 'Cena',
});

/**
 * Parto una fecha ISO en números: '2026-11-23' → [2026, 11, 23].
 * @param {string} iso
 * @returns {number[]}
 */
function partes(iso) {
  return iso.slice(0, 10).split('-').map(Number);
}

/**
 * Días de una fecha a otra (negativo si la segunda es anterior). Con
 * Date.UTC no hay cambio de hora: todos los días miden 24 h justas.
 * @param {string} desde
 * @param {string} hasta
 * @returns {number}
 */
export function diasEntre(desde, hasta) {
  const [a1, m1, d1] = partes(desde);
  const [a2, m2, d2] = partes(hasta);
  return (Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / MS_POR_DIA;
}

/**
 * El lunes de la semana de una fecha. Un domingo es el ÚLTIMO día de su
 * semana (en España la semana empieza en lunes), no el primero.
 * @param {string} iso
 * @returns {string}
 */
export function lunesDe(iso) {
  const [anio, mes, dia] = partes(iso);
  // getUTCDay(): 0 = domingo, 1 = lunes… Lo paso a 0 = lunes … 6 = domingo.
  const diaSemana = (new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay() + 6) % 7;
  return sumarDias(iso, -diaSemana);
}

/**
 * ¿Es una fecha ISO que existe y cae en lunes? Lo que pido en /semana/:lunes.
 * @param {unknown} texto
 * @returns {boolean}
 */
export function esLunes(texto) {
  return esFechaIso(texto) && lunesDe(texto) === texto;
}

/**
 * ¿Está la fecha dentro del margen del cuadrante, un año atrás y uno
 * adelante de hoy (D-50)? Los dos extremos valen.
 * @param {string} fecha
 * @param {string} hoy El hoy de quien pregunta (en el servidor, el de la casa).
 * @returns {boolean}
 */
export function dentroDelMargen(fecha, hoy) {
  return Math.abs(diasEntre(hoy, fecha)) <= DIAS_MARGEN_PLAN;
}

/**
 * "Semana del 23 al 29 de noviembre". Si cambia de mes, los dos meses ("del
 * 30 de noviembre al 6 de diciembre"); si cambia de año, también los años.
 * @param {string} lunes
 * @returns {string}
 */
export function textoSemana(lunes) {
  const domingo = sumarDias(lunes, 6);
  const [anio1, mes1, dia1] = partes(lunes);
  const [anio2, mes2, dia2] = partes(domingo);
  const fin = `${dia2} de ${MESES[mes2 - 1]}`;

  if (anio1 !== anio2) {
    return `Semana del ${dia1} de ${MESES[mes1 - 1]} de ${anio1} al ${fin} de ${anio2}`;
  }
  if (mes1 !== mes2) {
    return `Semana del ${dia1} de ${MESES[mes1 - 1]} al ${fin}`;
  }
  return `Semana del ${dia1} al ${fin}`;
}

const DIAS = Object.freeze(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']);

/**
 * "Martes 24": el día de la semana y el número, como en la cabecera de cada día.
 * @param {string} fecha
 * @returns {string}
 */
export function textoDia(fecha) {
  const [anio, mes, dia] = partes(fecha);
  const diaSemana = (new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay() + 6) % 7;
  return `${DIAS[diaSemana]} ${dia}`;
}

/**
 * "Martes 24 de noviembre": el día con su mes, para el título del Plan del día.
 * @param {string} fecha
 * @returns {string}
 */
export function textoDiaLargo(fecha) {
  return `${textoDia(fecha)} de ${MESES[partes(fecha)[1] - 1]}`;
}

/**
 * Un plato dentro de una frase: "Tortilla de patatas" → "tortilla de patatas".
 * @param {string} plato
 */
const enFrase = (plato) => plato.charAt(0).toLocaleLowerCase('es') + plato.slice(1);

/**
 * El título del aviso de la noche anterior (§7.4): "Mañana comes lentejas y
 * cenas tortilla de patatas", o solo lo que haya. null si no hay nada (un
 * día "fuera de casa" no avisa).
 * @param {string | null} comida
 * @param {string | null} cena
 * @returns {string | null}
 */
export function textoAviso(comida, cena) {
  if (comida && cena) return `Mañana comes ${enFrase(comida)} y cenas ${enFrase(cena)}`;
  if (comida) return `Mañana comes ${enFrase(comida)}`;
  if (cena) return `Mañana cenas ${enFrase(cena)}`;
  return null;
}

/**
 * Lo que se come en un hueco, para enseñarlo: la receta, el plato escrito o
 * "Fuera de casa" (su nota, si la tiene, la enseña quien me llama). null si
 * está vacío.
 * @param {{ receta: { nombre: string } | null, texto: string | null, fueraDeCasa: boolean } | null | undefined} hueco
 * @returns {string | null}
 */
export function nombrePlato(hueco) {
  if (!hueco) return null;
  // Primero "fuera de casa": su texto es la nota, no el plato.
  if (hueco.fueraDeCasa) return 'Fuera de casa';
  if (hueco.receta) return hueco.receta.nombre;
  return hueco.texto || null;
}

/**
 * Lo que recomienda AESAN por semana (informe de recomendaciones dietéticas
 * sostenibles de 2022, comprobado en aesan.gob.es el 2026-11-16, D-50). Solo
 * los grupos con cifra SEMANAL: lo diario (hortalizas, fruta, cereales) no se
 * puede contar con un plato por comida. La carne blanca y la roja suman juntas.
 * @typedef {Object} ObjetivoAesan
 * @property {string} clave
 * @property {string} etiqueta
 * @property {readonly import('./constantes.js').GrupoAlimentos[]} grupos Los que cuentan.
 * @property {number} [minimo] Al menos tantas veces.
 * @property {number} [maximo] Como mucho tantas veces.
 */

/** @type {readonly ObjetivoAesan[]} */
export const OBJETIVOS_AESAN = Object.freeze([
  { clave: 'legumbres', etiqueta: 'Legumbres', grupos: ['legumbres'], minimo: 4 },
  { clave: 'pescado', etiqueta: 'Pescado', grupos: ['pescado'], minimo: 3 },
  { clave: 'huevos', etiqueta: 'Huevos', grupos: ['huevos'], maximo: 4 },
  { clave: 'carne', etiqueta: 'Carne', grupos: ['carne_blanca', 'carne_roja'], maximo: 3 },
]);

/** De dónde salen las cifras, para enlazarlo junto al equilibrio. */
export const FUENTE_AESAN = 'https://www.aesan.gob.es/actualidad/actualidad-noticias/recomendaciones_dieteticas';

/**
 * @typedef {Object} LineaEquilibrio
 * @property {string} clave
 * @property {string} etiqueta
 * @property {number} veces
 * @property {'bien' | 'faltan' | 'demasiado'} estado
 * @property {string} texto "1 de 4 o más", "4 de 3 como mucho"…
 * @property {string | null} consejo Por ahora, solo "Mejor aves y conejo." en la carne.
 */

/**
 * El equilibrio de una semana: cuántas veces sale cada grupo frente a AESAN.
 * Cuento HUECOS con grupo, no raciones: es orientativo. Los huecos sin grupo
 * y los de "fuera de casa" no cuentan.
 * @param {{ grupo: import('./constantes.js').GrupoAlimentos | null, fueraDeCasa?: boolean }[]} huecos
 * @returns {{ objetivos: LineaEquilibrio[], otros: { grupo: string, etiqueta: string, veces: number }[], conGrupo: number }}
 */
export function equilibrioSemana(huecos) {
  /** @type {Record<string, number>} */
  const veces = Object.fromEntries(GRUPOS_ALIMENTOS.map((grupo) => [grupo, 0]));
  let conGrupo = 0;
  for (const hueco of huecos) {
    if (hueco.fueraDeCasa || !hueco.grupo || !(hueco.grupo in veces)) continue;
    veces[hueco.grupo] += 1;
    conGrupo += 1;
  }

  const objetivos = OBJETIVOS_AESAN.map(({ clave, etiqueta, grupos, minimo, maximo }) => {
    const total = grupos.reduce((suma, grupo) => suma + veces[grupo], 0);
    /** @type {LineaEquilibrio['estado']} */
    let estado = 'bien';
    let texto;
    if (minimo !== undefined) {
      if (total < minimo) estado = 'faltan';
      texto = `${total} de ${minimo} o más`;
    } else {
      if (total > maximo) estado = 'demasiado';
      texto = `${total} de ${maximo} como mucho`;
    }
    // AESAN pide priorizar aves y conejo: lo digo si gana la carne roja.
    const consejo = clave === 'carne' && veces.carne_roja > veces.carne_blanca ? 'Mejor aves y conejo.' : null;
    return { clave, etiqueta, veces: total, estado, texto, consejo };
  });

  // Los grupos sin cifra de AESAN, solo si han salido.
  const conObjetivo = new Set(OBJETIVOS_AESAN.flatMap((objetivo) => objetivo.grupos));
  const otros = GRUPOS_ALIMENTOS.filter((grupo) => !conObjetivo.has(grupo) && veces[grupo] > 0).map((grupo) => ({
    grupo,
    etiqueta: ETIQUETAS_GRUPO[grupo],
    veces: veces[grupo],
  }));

  return { objetivos, otros, conGrupo };
}

/** Para "Cuarta vez de carne…". Una semana tiene 14 huecos como mucho. */
const ORDINALES = Object.freeze([
  '',
  'Primera',
  'Segunda',
  'Tercera',
  'Cuarta',
  'Quinta',
  'Sexta',
  'Séptima',
  'Octava',
  'Novena',
  'Décima',
  'Undécima',
  'Duodécima',
  'Decimotercera',
  'Decimocuarta',
]);

/**
 * Los avisos de cada día de la semana, para enseñarlos junto a ese día:
 * - el mismo grupo en la comida y en la cena ("mejor variar", D-48);
 * - el día en que se pasa del máximo de AESAN (carne, huevos), con la vez
 *   más alta de ese día.
 * "Otro" no avisa (no dice qué se come) y "fuera de casa" no cuenta.
 * @param {{ fecha: string, tipo: string, grupo: string | null, fueraDeCasa?: boolean }[]} huecos Los de la semana.
 * @returns {Record<string, string[]>} Por fecha; los días sin avisos no salen.
 */
export function avisosDia(huecos) {
  /** @type {Record<string, string[]>} */
  const avisos = {};
  const poner = (fecha, texto) => {
    avisos[fecha] ??= [];
    avisos[fecha].push(texto);
  };

  // En orden: por fecha y, dentro del día, la comida antes que la cena.
  const conGrupo = huecos
    .filter((hueco) => hueco.grupo && !hueco.fueraDeCasa)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || Number(a.tipo === 'cena') - Number(b.tipo === 'cena'));

  // 1. El mismo grupo dos veces el mismo día.
  for (const comida of conGrupo.filter((hueco) => hueco.tipo === 'comida')) {
    const cena = conGrupo.find((hueco) => hueco.fecha === comida.fecha && hueco.tipo === 'cena');
    if (cena && cena.grupo === comida.grupo && comida.grupo !== 'otro') {
      poner(comida.fecha, `${ETIQUETAS_GRUPO[comida.grupo]} en la comida y en la cena: mejor variar.`);
    }
  }

  // 2. Pasar del máximo: cuento en orden y me quedo con la vez más alta de cada día.
  for (const { etiqueta, grupos, maximo } of OBJETIVOS_AESAN) {
    if (maximo === undefined) continue;
    let veces = 0;
    /** @type {Map<string, number>} */
    const pasadas = new Map();
    for (const hueco of conGrupo) {
      if (!grupos.includes(hueco.grupo)) continue;
      veces += 1;
      if (veces > maximo) pasadas.set(hueco.fecha, veces);
    }
    for (const [fecha, vez] of pasadas) {
      poner(fecha, `${ORDINALES[vez]} vez de ${etiqueta.toLowerCase()} esta semana (AESAN: ${maximo} como mucho).`);
    }
  }

  return avisos;
}
