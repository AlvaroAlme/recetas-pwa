/**
 * @file Las capturas de la landing (fase 24, D-71). Lo lanzo yo a mano cuando
 * cambia una pantalla de las que salen en la landing; la app no lo usa.
 *
 * Son tres pasos y este archivo hace el primero y el último:
 *
 * 1. `node herramientas/capturasLanding.js cuenta "<contraseña>"`
 *    Con `npm.cmd run dev` arrancado, crea (o rellena) la cuenta de Lucía,
 *    demo@prueba.test, en la base de DESARROLLO: 16 productos, 7 recetas, la
 *    semana de esta semana, 4 cosas en la lista. Llama a la API como la app,
 *    así que todo pasa por las mismas validaciones. Si la cuenta ya existe,
 *    entra y AÑADE: para empezar de cero, borrarla antes desde Perfil.
 *
 * 2. Las capturas, a mano o con el Playwright de Claude (no es un paquete
 *    del proyecto: no lo instalo solo para esto). Lo que importa:
 *    - 375 × 812 con deviceScaleFactor 2 (salen PNG de 750 × 1624),
 *      isMobile y hasTouch (sin barra de scroll), reducedMotion 'reduce',
 *      locale es-ES y zona Europe/Madrid, y serviceWorkers 'block'.
 *    - Cinco pantallas, en claro y en oscuro (colorScheme): Inicio (/),
 *      Nuevo producto (/producto/nuevo, con dos en "Para añadir" y el yogur
 *      a medias), Usar pronto (/inventario), Ayudante (/ayudante, con una
 *      pregunta de verdad: gasta IA, preguntar antes y dejar los avisos de
 *      IA a NULL al acabar) y Semana (/semana).
 *    - Se guardan en `capturas-originales/` como `inicio-claro.png`,
 *      `inicio-oscuro.png`… (la carpeta no se sube: .gitignore).
 *
 * 3. `node herramientas/capturasLanding.js webp`
 *    Pasa cada PNG a dos WebP en web/img/landing/: `captura-<nombre>-375.webp`
 *    y `captura-<nombre>-750.webp` (la de doble densidad, la del iPhone).
 *    Como en las fotos de temporada (herramientas/fotos.js), con sharp.
 */
import { readdir } from 'node:fs/promises';
import path from 'node:path';

/** Desde Node llamo a 127.0.0.1: "localhost" lo resuelve a ::1 y falla. */
const BASE = 'http://127.0.0.1:3000';
/** Pero el Origin tiene que ser el de APP_ORIGEN o las escrituras dan 403. */
const ORIGEN = 'http://localhost:3000';

const CAPTURAS = 'capturas-originales';
const DESTINO = path.join('web', 'img', 'landing');
const ANCHOS = [375, 750];
/** 82 en vez del 75 de las fotos: en una captura hay letra pequeña. */
const CALIDAD = 82;

/** La cookie de sesión, que me guardo al entrar como hace el navegador. */
let cookie = '';

/**
 * Una llamada a la API con mi sesión. Si no sale bien, lanzo un error con
 * lo que ha contestado el servidor, para ver qué validación ha fallado.
 * @param {string} metodo
 * @param {string} ruta
 * @param {object} [cuerpo]
 */
async function llamar(metodo, ruta, cuerpo) {
  const respuesta = await fetch(BASE + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Origin: ORIGEN, ...(cookie ? { Cookie: cookie } : {}) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const galleta = respuesta.headers.get('set-cookie');
  if (galleta) cookie = galleta.split(';')[0];
  const texto = await respuesta.text();
  if (!respuesta.ok) throw new Error(`${metodo} ${ruta}: ${respuesta.status} ${texto}`);
  return texto ? JSON.parse(texto) : null;
}

/**
 * La fecha de dentro de n días (o de hace n, si es negativo), como AAAA-MM-DD.
 * Parto de las 12 del mediodía para que pasar a UTC no me cambie de día.
 * @param {number} n
 */
function dia(n) {
  const fecha = new Date();
  fecha.setHours(12, 0, 0, 0);
  fecha.setDate(fecha.getDate() + n);
  return fecha.toISOString().slice(0, 10);
}

/** Lo que tiene Lucía: [nombre, cantidad, unidad, ubicación, caduca en n días o null]. */
const PRODUCTOS = [
  ['Pechuga de pollo', 500, 'g', 'nevera', -1],
  ['Espinacas', 300, 'g', 'nevera', 0],
  ['Yogur natural', 4, 'unidades', 'nevera', 1],
  ['Queso fresco', 250, 'g', 'nevera', 4],
  ['Tomates', 1, 'kg', 'nevera', 5],
  ['Leche entera', 2, 'l', 'nevera', 6],
  ['Calabaza', 1, 'kg', 'nevera', 7],
  ['Huevos', 12, 'unidades', 'nevera', 9],
  ['Arroz', 1, 'kg', 'despensa', null],
  ['Lentejas', 500, 'g', 'despensa', null],
  ['Pasta', 500, 'g', 'despensa', null],
  ['Aceite de oliva', 1, 'l', 'despensa', null],
  ['Cebollas', 1, 'kg', 'despensa', 20],
  ['Ajo', 3, 'unidades', 'despensa', 25],
  ['Guisantes', 400, 'g', 'congelador', 90],
  ['Merluza', 600, 'g', 'congelador', 60],
];

/** Sus recetas. Los ingredientes, como [nombre, cantidad, unidad]. */
const RECETAS = {
  crema: {
    nombre: 'Crema de calabaza y espinacas', raciones: 2, minutos: 30, dificultad: 'facil',
    ingredientes: [['Calabaza', 600, 'g'], ['Espinacas', 150, 'g'], ['Cebollas', 150, 'g'], ['Ajo', 1, 'unidades'], ['Aceite de oliva', 20, 'ml'], ['Leche entera', 200, 'ml']],
    pasos: ['Pocha la cebolla y el ajo en el aceite.', 'Añade la calabaza en dados y cúbrela de agua; 20 minutos.', 'Echa las espinacas y la leche, y tritúralo todo.'],
  },
  tortilla: {
    nombre: 'Tortilla de patatas', raciones: 4, minutos: 40, dificultad: 'media',
    ingredientes: [['Huevos', 6, 'unidades'], ['Patatas', 600, 'g'], ['Cebollas', 150, 'g'], ['Aceite de oliva', 100, 'ml']],
    pasos: ['Fríe las patatas y la cebolla a fuego lento.', 'Mézclalas con los huevos batidos.', 'Cuájala por los dos lados.'],
  },
  lentejas: {
    nombre: 'Lentejas con verduras', raciones: 4, minutos: 45, dificultad: 'facil',
    ingredientes: [['Lentejas', 300, 'g'], ['Cebollas', 100, 'g'], ['Tomates', 200, 'g'], ['Ajo', 1, 'unidades'], ['Aceite de oliva', 20, 'ml']],
    pasos: ['Sofríe la cebolla, el ajo y el tomate.', 'Añade las lentejas y agua; 35 minutos.'],
  },
  arroz: {
    nombre: 'Arroz al horno', raciones: 4, minutos: 60, dificultad: 'media',
    ingredientes: [['Arroz', 300, 'g'], ['Tomates', 200, 'g'], ['Ajo', 1, 'unidades'], ['Aceite de oliva', 40, 'ml']],
    pasos: ['Sofríe el tomate y el ajo en una cazuela de barro.', 'Añade el arroz y el caldo, y al horno 25 minutos.'],
  },
  curry: {
    nombre: 'Pollo al curry', raciones: 2, minutos: 35, dificultad: 'facil',
    ingredientes: [['Pechuga de pollo', 400, 'g'], ['Cebollas', 100, 'g'], ['Leche entera', 200, 'ml'], ['Curry en polvo', 10, 'g'], ['Arroz', 200, 'g']],
    pasos: ['Dora el pollo en tacos con la cebolla.', 'Añade el curry y la leche; 15 minutos.', 'Sírvelo con el arroz.'],
  },
  pizza: {
    nombre: 'Pizza casera', raciones: 2, minutos: 50, dificultad: 'media',
    ingredientes: [['Harina', 300, 'g'], ['Tomates', 200, 'g'], ['Queso fresco', 150, 'g']],
    pasos: ['Haz la masa y déjala reposar.', 'Estírala, pon el tomate y el queso, y al horno 15 minutos.'],
  },
  ensalada: {
    nombre: 'Ensalada de tomate y queso', raciones: 2, minutos: 10, dificultad: 'facil',
    ingredientes: [['Tomates', 300, 'g'], ['Queso fresco', 100, 'g'], ['Aceite de oliva', 20, 'ml']],
    pasos: ['Corta el tomate y el queso.', 'Aliña con el aceite y sal.'],
  },
};

/** La semana, de lunes a domingo: [comida, cena]. null = cena fuera de casa. */
const SEMANA = [
  ['lentejas', 'ensalada'], ['arroz', 'pizza'], ['curry', 'ensalada'], ['crema', 'tortilla'],
  ['lentejas', 'pizza'], ['arroz', null], ['curry', 'ensalada'],
];

/** Lo que falta en la lista: poco, que en el paso 4 no pese (D-71). */
const LISTA = ['Patatas', 'Pan', 'Plátanos', 'Café'];

/**
 * Paso 1: la cuenta de Lucía con todo lo de arriba.
 * @param {string} contrasena La de demo@prueba.test (está en CLAUDE.md: es
 * solo de la base de desarrollo).
 */
async function crearCuenta(contrasena) {
  if (!contrasena) throw new Error('Falta la contraseña: node herramientas/capturasLanding.js cuenta "<contraseña>"');
  try {
    await llamar('POST', '/api/auth/registro', { email: 'demo@prueba.test', nombre: 'Lucía', contrasena, acepta: true });
  } catch (error) {
    // 409: ya existe. Entro con ella y sigo.
    if (!String(error).includes(': 409 ')) throw error;
  }
  // Crear la cuenta ya no entra (D-85): entro siempre. Si es nueva, antes hay
  // que confirmar el email con el enlace que sale en la terminal del servidor.
  try {
    await llamar('POST', '/api/auth/login', { email: 'demo@prueba.test', contrasena });
  } catch (error) {
    if (!String(error).includes(': 403 ')) throw error;
    throw new Error('Confirma demo@prueba.test con el enlace de la terminal del servidor y vuelve a lanzarlo.');
  }

  for (const [nombre, cantidad, unidad, ubicacion, caduca] of PRODUCTOS) {
    const fechaCaducidad = caduca === null ? null : dia(caduca);
    await llamar('POST', '/api/productos', { nombre, cantidad, unidad, ubicacion, fechaCaducidad });
  }

  const ids = {};
  for (const [clave, receta] of Object.entries(RECETAS)) {
    const ingredientes = receta.ingredientes.map(([nombre, cantidad, unidad]) => ({ nombre, cantidad, unidad }));
    const { id } = await llamar('POST', '/api/recetas', { ...receta, ingredientes });
    ids[clave] = id;
  }

  // El lunes de esta semana: getDay() da 0 el domingo, así que (día + 6) % 7
  // son los días que han pasado desde el lunes.
  const desdeLunes = (new Date().getDay() + 6) % 7;
  for (const [i, [comida, cena]] of SEMANA.entries()) {
    const fecha = dia(i - desdeLunes);
    await llamar('PUT', `/api/plan/${fecha}/comida`, { recetaId: ids[comida] });
    await llamar('PUT', `/api/plan/${fecha}/cena`, cena ? { recetaId: ids[cena] } : { fueraDeCasa: true, texto: 'Cena con amigos' });
  }

  for (const nombre of LISTA) {
    await llamar('POST', '/api/lista', { nombre });
  }
  console.log('Lucía lista:', PRODUCTOS.length, 'productos,', Object.keys(RECETAS).length, 'recetas, la semana y', LISTA.length, 'cosas en la lista.');
}

/** Paso 3: de PNG a WebP. Importo sharp aquí para que "cuenta" no lo necesite. */
async function pasarAWebp() {
  const { default: sharp } = await import('sharp');
  // Si la carpeta no existe, readdir lanza ENOENT: lo cambio por una lista
  // vacía y el aviso de abajo dice qué falta.
  const archivos = await readdir(CAPTURAS).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const nombres = archivos.filter((nombre) => nombre.endsWith('.png'));
  if (nombres.length === 0) throw new Error(`No hay ningún PNG en ${CAPTURAS}/`);
  for (const nombre of nombres) {
    const base = path.basename(nombre, '.png');
    for (const ancho of ANCHOS) {
      const salida = path.join(DESTINO, `captura-${base}-${ancho}.webp`);
      const info = await sharp(path.join(CAPTURAS, nombre)).resize({ width: ancho }).webp({ quality: CALIDAD }).toFile(salida);
      console.log(path.basename(salida), `${info.width} × ${info.height}`, `${Math.round(info.size / 1024)} KB`);
    }
  }
}

const [, , orden, contrasena] = process.argv;
if (orden === 'cuenta') await crearCuenta(contrasena);
else if (orden === 'webp') await pasarAWebp();
else console.log('Uso: node herramientas/capturasLanding.js cuenta "<contraseña>"  |  webp');
