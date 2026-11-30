/**
 * @file Prepara las fotos de temporada (fase 19, D-66). Lo lanzo yo a mano
 * cuando cambio alguna foto, con "npm.cmd run fotos"; la app no lo usa.
 *
 * Lee cada `fotos-originales/<clave>.jpg` (las descargadas de Unsplash y
 * Pexels, que no se suben) y escribe dos WebP en `web/img/temporada/`:
 * `<clave>-600.webp` para pantallas normales y `<clave>-1200.webp` para las
 * de doble densidad, como la del iPhone. Las dos, recortadas a 2:1.
 *
 * El recorte no es por el centro: sharp busca la zona "importante" de la
 * foto (la de más detalle, color y contraste, sharp.strategy.attention) y
 * corta alrededor de ella. Si alguna queda mal, se recorta a mano la
 * original y se vuelve a lanzar.
 *
 * Las claves que valen son las fotos que pinta la app: un momento de
 * MOMENTOS, una receta de RECETAS_TIPICAS o el banner de productos. Si
 * sobra o falta alguna, lo digo, para que no se suba una foto que nadie usa
 * ni falte una que sí.
 */
import { readdir, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { MOMENTOS } from '../compartido/temporada.js';
import { RECETAS_TIPICAS } from '../compartido/recetasTipicas.js';

const ORIGEN = 'fotos-originales';
const DESTINO = path.join('web', 'img', 'temporada');

/** Los anchos que guardo; el alto es la mitad (2:1). */
const ANCHOS = [600, 1200];

/** Calidad de WebP: 75 se ve igual que la original a este tamaño y pesa mucho menos. */
const CALIDAD = 75;

/** La foto fija del banner "Productos de temporada" (P-33). */
const BANNER = 'banner-productos';

/**
 * Las fotos en las que el recorte automático se equivoca (casi todas,
 * verticales: de una foto alta, una franja 2:1 es muy poco). Para ellas digo
 * yo a qué altura corto: 0 es la franja de arriba, 1 la de abajo y 0,5 la
 * del centro. Lo miré con el autor en una hoja con todas (2026-11-30).
 * @type {Readonly<Record<string, number>>}
 */
const ENCUADRES = Object.freeze({
  semana_santa: 0.4, // los capirotes y las caras de los nazarenos, no el balcón
  salmorejo: 0.56, // los vasos de salmorejo, no el pepino
  'roscon-de-reyes': 1, // el roscón está abajo, en el centro de la mesa
  panellets: 0.66, // los dulces, no el tapete
});

/**
 * La parte de la original que corto a 2:1: toda la anchura y, de alto, la
 * mitad del ancho, a la altura que diga ENCUADRES.
 * @param {string} ruta
 * @param {number} altura De 0 (arriba) a 1 (abajo).
 */
async function franja(ruta, altura) {
  const { width, height } = await sharp(ruta).metadata();
  const alto = Math.min(height, Math.round(width / 2));
  return { left: 0, top: Math.round((height - alto) * altura), width, height: alto };
}

const claves = new Set([...Object.keys(MOMENTOS), ...Object.keys(RECETAS_TIPICAS), BANNER]);

await mkdir(DESTINO, { recursive: true });

const originales = (await readdir(ORIGEN)).filter((archivo) => archivo.endsWith('.jpg'));
let total = 0;

for (const archivo of originales) {
  const clave = path.basename(archivo, '.jpg');
  if (!claves.has(clave)) {
    console.warn(`Me salto ${archivo}: no es de ningún momento, receta ni banner.`);
    continue;
  }
  claves.delete(clave);

  const ruta = path.join(ORIGEN, archivo);
  // Si tiene encuadre a mano, primero corto esa franja; si no, sharp elige.
  const recorte = clave in ENCUADRES ? await franja(ruta, ENCUADRES[clave]) : null;
  const tamanos = [];
  for (const ancho of ANCHOS) {
    const salida = path.join(DESTINO, `${clave}-${ancho}.webp`);
    const imagen = sharp(ruta);
    if (recorte) imagen.extract(recorte);
    await imagen
      .resize({ width: ancho, height: ancho / 2, fit: 'cover', position: sharp.strategy.attention })
      .webp({ quality: CALIDAD })
      .toFile(salida);
    const { size } = await stat(salida);
    total += size;
    tamanos.push(`${ancho}: ${Math.round(size / 1024)} KB`);
  }
  console.log(`${clave} (${tamanos.join(', ')})`);
}

if (claves.size > 0) console.warn(`Sin foto: ${[...claves].join(', ')}.`);
console.log(`Total: ${(total / 1024 / 1024).toFixed(1)} MB en ${DESTINO}.`);
