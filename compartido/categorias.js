/**
 * @file La categoría de un producto por su nombre (D-65), compartida por el
 * navegador (proponerla al escribir) y el servidor (la migración, la Lista
 * de la compra y lo que llegue sin categoría).
 *
 * El orden en que decido:
 * 1. El nombre entero está en la lista fija (ALIMENTOS_POR_CATEGORIA):
 *    "Tomate frito" es Despensa aunque lleve "tomate".
 * 2. Si no, miro sus palabras de una en una, de izquierda a derecha, y me
 *    quedo con la PRIMERA que conozco: en español lo importante va delante
 *    ("Yogur de fresa" es un yogur; "Caldo de verduras", un caldo).
 * 3. Si ninguna me suena, "otros".
 *
 * El historial del hogar (lo que la casa ya usó) va antes que todo esto, pero
 * eso lo mira quien me llama: aquí no hay datos de nadie.
 */
import { ALIMENTOS_POR_CATEGORIA } from './sugerencias.js';
import { claveNombre } from './texto.js';

/**
 * Palabras que dicen la categoría, en singular y sin tildes (como las deja
 * normalizar()). Sin cortes genéricos como "lomo", "filete" o "pechuga":
 * "Lomo de salmón" lo decide "salmón".
 * @type {Readonly<Record<import('./constantes.js').Categoria, readonly string[]>>}
 */
const PALABRAS_CATEGORIA = Object.freeze({
  verduras: [
    'verdura', 'tomate', 'lechuga', 'cebolla', 'cebolleta', 'ajo', 'patata', 'zanahoria', 'pimiento', 'calabacin', 'berenjena', 'pepino',
    'espinaca', 'brocoli', 'coliflor', 'champinon', 'seta', 'puerro', 'guisante', 'acelga', 'alcachofa', 'apio', 'calabaza', 'col', 'repollo',
    'rucula', 'canonigo', 'esparrago', 'remolacha', 'nabo', 'rabano', 'perejil', 'cilantro', 'albahaca', 'ensalada', 'judia',
    // Las de temporada (D-66) que aún no estaban.
    'cardo', 'lombarda', 'endibia', 'escarola', 'boniato',
  ],
  fruta: [
    'fruta', 'manzana', 'platano', 'naranja', 'mandarina', 'pera', 'fresa', 'uva', 'limon', 'lima', 'kiwi', 'melon', 'sandia', 'aguacate',
    'pina', 'melocoton', 'nectarina', 'albaricoque', 'cereza', 'mango', 'ciruela', 'frambuesa', 'arandano', 'higo', 'granada', 'coco',
    'breva', 'caqui', 'chirimoya', 'membrillo', 'nispero', 'paraguaya', 'pomelo', 'castana',
  ],
  carne: [
    'carne', 'pollo', 'pavo', 'ternera', 'vaca', 'buey', 'cerdo', 'cordero', 'conejo', 'pato', 'hamburguesa', 'salchicha', 'jamon',
    'chorizo', 'bacon', 'panceta', 'solomillo', 'costilla', 'albondiga', 'fuet', 'salchichon', 'morcilla', 'mortadela', 'embutido',
  ],
  pescado: [
    'pescado', 'marisco', 'merluza', 'salmon', 'bacalao', 'atun', 'sardina', 'boqueron', 'anchoa', 'dorada', 'lubina', 'rape', 'trucha',
    'caballa', 'gamba', 'langostino', 'calamar', 'sepia', 'pulpo', 'mejillon', 'almeja', 'surimi', 'gula',
    'besugo', 'bacaladilla', 'mero', 'pez', 'jurel', 'bonito', 'palometa', 'salmonete',
  ],
  lacteos: ['leche', 'yogur', 'queso', 'mantequilla', 'nata', 'kefir', 'cuajada', 'natilla', 'flan', 'requeson', 'mozzarella'],
  huevos: ['huevo'],
  legumbres: ['legumbre', 'lenteja', 'garbanzo', 'alubia', 'judion', 'soja', 'haba', 'frijol'],
  pasta_arroz: ['pasta', 'arroz', 'macarron', 'espagueti', 'spaghetti', 'fideo', 'tallarin', 'lasana', 'ravioli', 'tortellini', 'cuscus', 'quinoa'],
  despensa: [
    'harina', 'azucar', 'sal', 'aceite', 'vinagre', 'pan', 'galleta', 'cereal', 'avena', 'cafe', 'cacao', 'te', 'infusion', 'caldo',
    'conserva', 'especia', 'pimienta', 'oregano', 'canela', 'levadura', 'miel', 'mermelada', 'chocolate', 'salsa', 'mayonesa', 'ketchup',
    'mostaza', 'almendra', 'nuez', 'cacahuete', 'bizcocho', 'tostada', 'turron', 'polvoron', 'mazapan',
  ],
  otros: [],
});

/** palabra → categoría, para buscar en un paso. */
const POR_PALABRA = new Map(
  Object.entries(PALABRAS_CATEGORIA).flatMap(([categoria, palabras]) => palabras.map((palabra) => [palabra, categoria]))
);

/** nombre de la lista fija (como clave) → categoría. */
const POR_NOMBRE = new Map(
  Object.entries(ALIMENTOS_POR_CATEGORIA).flatMap(([categoria, nombres]) => nombres.map((nombre) => [claveNombre(nombre), categoria]))
);

/**
 * Las formas en singular que pruebo de una palabra: "tomates" → tomate,
 * "limones" → limon, "champinones" → champinon. Primero la palabra tal
 * cual ("arroz", "pescado").
 * @param {string} palabra Ya normalizada.
 * @returns {string[]}
 */
function formas(palabra) {
  const lista = [palabra];
  if (palabra.endsWith('es')) lista.push(palabra.slice(0, -2));
  if (palabra.endsWith('s')) lista.push(palabra.slice(0, -1));
  return lista;
}

/**
 * La categoría que le toca a un nombre, sin mirar el historial de nadie.
 * @param {string} nombre "Espinacas", "Yogur de fresa", "Bimbo integral"…
 * @returns {import('./constantes.js').Categoria} "otros" si no lo sé.
 */
export function categoriaPorNombre(nombre) {
  const clave = claveNombre(nombre);
  const exacta = POR_NOMBRE.get(clave);
  if (exacta) return exacta;
  for (const palabra of clave.split(' ')) {
    for (const forma of formas(palabra)) {
      const categoria = POR_PALABRA.get(forma);
      if (categoria) return categoria;
    }
  }
  return 'otros';
}
