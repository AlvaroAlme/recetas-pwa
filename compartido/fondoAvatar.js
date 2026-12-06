/**
 * @file El fondo del círculo de cada avatar (D-76): mostaza clara o cielo,
 * el que más se separe del color del blob. Sin esto, los blobs amarillos,
 * oliva o naranjas se pierden sobre la mostaza (como el de Lucía). Son los
 * dos colores de los dibujos de las listas, así que los avatares quedan
 * igual que ellos. Eso, en claro; en oscuro todos van sobre el azul, salvo
 * los blobs muy oscuros, que se perderían en él y van sobre arena
 * (esBlobOscuro).
 *
 * Lo pongo en compartido/ (aunque solo lo usa el navegador) para poder
 * probarlo con node:test: avatar.js importa blobatar de /vendor/ y en Node
 * no se puede cargar.
 */

/**
 * Los dos fondos en claro. Tienen que ser los de --color-dibujo y
 * --color-dibujo-2 de tokens.css: si cambian allí, aquí también.
 */
export const FONDOS_AVATAR = Object.freeze({ mostaza: '#f5d38f', cielo: '#8fb3c9' });

/**
 * Elijo el fondo del avatar según el color de su cuerpo.
 * @param {string} colorCuerpo En hexadecimal, "#rrggbb" (el fill de blobatar).
 * @returns {'mostaza' | 'cielo'} Si el color no se entiende, mostaza.
 */
export function fondoAvatar(colorCuerpo) {
  const cuerpo = aOklab(colorCuerpo);
  if (!cuerpo) return 'mostaza';
  const hastaMostaza = distancia(cuerpo, aOklab(FONDOS_AVATAR.mostaza));
  const hastaCielo = distancia(cuerpo, aOklab(FONDOS_AVATAR.cielo));
  return hastaCielo > hastaMostaza ? 'cielo' : 'mostaza';
}

/**
 * Por debajo de esta luminosidad (la L de OKLab, de 0 a 1), el blob es muy
 * oscuro: el azul del círculo en oscuro tiene 0,38. Son un 6 % de los blobs.
 */
const L_BLOB_OSCURO = 0.45;

/**
 * ¿Se perdería el blob sobre el azul del círculo en modo oscuro?
 * @param {string} colorCuerpo "#rrggbb".
 * @returns {boolean} false si el color no se entiende.
 */
export function esBlobOscuro(colorCuerpo) {
  const cuerpo = aOklab(colorCuerpo);
  return cuerpo !== null && cuerpo[0] < L_BLOB_OSCURO;
}

/**
 * La distancia de TONO entre dos colores en OKLab: solo los ejes a (verde a
 * rojo) y b (azul a amarillo), sin la L (lo claro u oscuro). Lo que hace
 * que un blob se pierda sobre la mostaza es que sea de su familia (un oliva
 * oscuro choca con ella aunque sea mucho más oscuro); si cuento la L, el
 * oliva de Lucía saldría "lejos" de la mostaza.
 * @param {number[]} a [L, a, b]
 * @param {number[]} b [L, a, b]
 * @returns {number}
 */
function distancia(a, b) {
  return Math.hypot(a[1] - b[1], a[2] - b[2]);
}

/**
 * De "#rrggbb" a OKLab, con las fórmulas de Björn Ottosson (el autor de
 * OKLab): primero a RGB lineal (quitando la curva del sRGB) y luego dos
 * multiplicaciones por matrices con una raíz cúbica en medio.
 * @param {string} hex
 * @returns {number[] | null} [L, a, b], o null si no es "#rrggbb".
 */
function aOklab(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const [r, g, b] = [1, 3, 5].map((inicio) => lineal(parseInt(hex.slice(inicio, inicio + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/**
 * Quito la curva del sRGB a un canal (0 a 1).
 * @param {number} canal
 * @returns {number}
 */
function lineal(canal) {
  return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
}
