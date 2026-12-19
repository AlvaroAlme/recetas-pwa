/**
 * @file Service Worker (ARQUITECTURA §8.1). Al instalarme guardo los archivos
 * de la app, y luego los sirvo desde esa caché: así la app abre al instante y
 * también sin red. Estoy en la raíz de web/ para que mi alcance sea toda la app.
 *
 * Cada vez que cambie algo de web/ o de compartido/ tengo que subir VERSION:
 * el navegador ve que este archivo es distinto, instala el nuevo y borra la
 * caché vieja.
 */
const VERSION = 'app-v92';

/** La copia de las respuestas de la API. Mismo nombre que en api.js. */
const CACHE_API = 'api-v1';

/** Lo que espero a la red antes de contestar con la copia (§8.1). */
const ESPERA_RED_MS = 8_000;

/** Lecturas de la API de las que no guardo copia. */
const SIN_COPIA = ['/api/salud', '/api/productos/nombres'];

/** Todo lo que necesita la app para arrancar sin red. */
const ARCHIVOS = [
  '/index.html',
  '/manifest.webmanifest',
  '/css/tokens.css',
  '/css/base.css',
  '/css/componentes.css',
  '/css/landing.css',
  '/js/app.js',
  '/js/analitica.js',
  '/js/api.js',
  '/js/archivoTicket.js',
  '/js/avisos.js',
  '/js/conexion.js',
  '/js/dom.js',
  '/js/gestoAtras.js',
  '/js/log.js',
  '/js/movimiento.js',
  '/js/reacciones.js',
  '/js/router.js',
  '/js/vistaInventario.js',
  '/js/yo.js',
  '/js/componentes/avatar.js',
  '/js/componentes/equilibrioSemana.js',
  '/js/componentes/filaCocinar.js',
  '/js/componentes/formularioProducto.js',
  '/js/componentes/formularioReceta.js',
  '/js/componentes/hueco.js',
  '/js/componentes/iconos.js',
  '/js/componentes/ilustraciones.js',
  '/js/componentes/lineaTicket.js',
  '/js/componentes/dibujos.js',
  '/js/componentes/menuFiltro.js',
  '/js/componentes/mensajeChat.js',
  '/js/componentes/panelAvisos.js',
  '/js/componentes/ruleta.js',
  '/js/componentes/avisoAnalitica.js',
  '/js/componentes/avisoPrivacidad.js',
  '/js/componentes/tickGuardado.js',
  '/js/componentes/seccionCalendario.js',
  '/js/componentes/sugerenciasNombre.js',
  '/js/componentes/tarjetaAcceso.js',
  '/js/componentes/reenviarEnlace.js',
  '/js/componentes/alimentacion.js',
  '/js/componentes/tarjetaFoto.js',
  '/js/componentes/tarjetaHuecos.js',
  '/js/componentes/tarjetaReceta.js',
  '/js/componentes/ui/index.js',
  '/js/componentes/vistaReceta.js',
  '/js/pantallas/ayudante.js',
  '/js/pantallas/bienvenida.js',
  '/js/pantallas/comunPerfil.js',
  '/js/pantallas/borrarCuenta.js',
  '/js/pantallas/cocinando.js',
  '/js/pantallas/cocinar.js',
  '/js/pantallas/confirmarEmail.js',
  '/js/pantallas/editarReceta.js',
  '/js/pantallas/entrar.js',
  '/js/pantallas/inicio.js',
  '/js/pantallas/inventario.js',
  '/js/pantallas/landing.js',
  '/js/pantallas/invitar.js',
  '/js/pantallas/lista.js',
  '/js/pantallas/noExiste.js',
  '/js/pantallas/perfil.js',
  '/js/pantallas/perfilAlimentacion.js',
  '/js/pantallas/perfilAvisos.js',
  '/js/pantallas/perfilDatos.js',
  '/js/pantallas/perfilHogar.js',
  '/js/pantallas/perfilIa.js',
  '/js/pantallas/perfilSeguridad.js',
  '/js/pantallas/planDia.js',
  '/js/pantallas/planificarHueco.js',
  '/js/pantallas/privacidad.js',
  '/js/pantallas/condiciones.js',
  '/js/pantallas/producto.js',
  '/js/pantallas/productosTemporada.js',
  '/js/pantallas/receta.js',
  '/js/pantallas/recetaTipica.js',
  '/js/pantallas/recetarioTipico.js',
  '/js/pantallas/recuperar.js',
  '/js/pantallas/recetas.js',
  '/js/pantallas/registro.js',
  '/js/pantallas/restablecer.js',
  '/js/pantallas/semana.js',
  '/js/pantallas/temporada.js',
  '/js/pantallas/ticket.js',
  '/js/pantallas/tupper.js',
  '/js/pantallas/unirse.js',
  '/compartido/analitica.js',
  '/compartido/categorias.js',
  '/compartido/cocina.js',
  '/compartido/constantes.js',
  '/compartido/dietas.js',
  '/compartido/fechas.js',
  '/compartido/fondoAvatar.js',
  '/compartido/formato.js',
  '/compartido/horas.js',
  '/compartido/plan.js',
  '/compartido/recetasTipicas.js',
  '/compartido/sugerencias.js',
  '/compartido/temporada.js',
  '/compartido/texto.js',
  '/compartido/ubicaciones.js',
  '/compartido/validacion.js',
  '/iconos/icono.svg',
  '/iconos/icono-192.png',
  '/iconos/icono-512.png',
  '/iconos/apple-touch-icon.png',
  '/fuentes/fraunces.woff2',
  // blobatar (D-52): app.js los sirve desde node_modules.
  '/vendor/blobatar/index.js',
  '/vendor/blobatar/internal.js',
  '/vendor/blobatar/expression.js',
  '/vendor/blobatar/motion.css',
  // Fase 19 (D-66): las fotos de los 7 momentos y la del banner de
  // productos, en sus dos medidas (unos 1,1 MB): la tarjeta de Inicio y
  // Temporada se ven con foto también sin red. Las de las recetas, no:
  // se guardan la primera vez que se ven (guardarFoto).
  ...['navidad', 'semana_santa', 'todos_los_santos', 'primavera', 'verano', 'otono', 'invierno', 'banner-productos'].flatMap(
    (clave) => [`/img/temporada/${clave}-600.webp`, `/img/temporada/${clave}-1200.webp`]
  ),
  // Fase 24 (D-71, D-73 y D-74): los dibujos de "Instálala" (unos 15 KB),
  // porque landing.js va en ARCHIVOS y el JS tiene que estar entero sin red.
  // Las capturas (unos 900 KB) no: la landing es para quien aún no tiene la
  // app, y eso pasa con red; sin red, el <img> se queda vacío y no rompe
  // nada. Las ilustraciones de la cocina, tampoco: se guardan al verse
  // (ILUSTRACIONES).
  ...['instalar-compartir', 'instalar-anadir', 'instalar-abrir', 'instalar-menu', 'instalar-descargar'].map(
    (nombre) => `/img/landing/${nombre}.svg`
  ),
  // Fase 25 (D-75): los personajes de la app (unos 67 KB). Al instalar y no
  // al verse: "Sin conexión" también es un vacío, y sin red el gorro no
  // podría llegar.
  // D-79: el gorro que asoma en Entrar y Crear cuenta.
  ...['gorro-saluda', 'gorro-cara', 'olla', 'gorro-asoma'].map((nombre) => `/img/personajes/${nombre}.webp`),
];

/** Las fotos de temporada que no están en ARCHIVOS se guardan al verse (D-66). */
const FOTOS_TEMPORADA = '/img/temporada/';

/**
 * Las ilustraciones de la cocina de la landing (D-74, unos 1,2 MB): se
 * guardan la primera vez que se ven, como las fotos. Quien tiene la app
 * instalada no ve la landing, así que no las descarga para nada. La portada
 * va en dos medidas: la de 1536 px es la del móvil (D-83).
 */
const ILUSTRACIONES = [
  'cocina',
  'cocina-portada',
  'cocina-portada-1536',
  'cocina-mesa',
  'gorro-saluda',
  'gorro-anda1',
  'gorro-anda2',
  'gorro-espinacas',
  'olla-personaje',
].map((nombre) => `/img/landing/${nombre}.webp`);

self.addEventListener('install', (evento) => {
  evento.waitUntil(precachear());
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(borrarVersionesViejas());
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  const url = new URL(peticion.url);

  // Solo me ocupo de las lecturas (GET) a mi propio servidor.
  if (peticion.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) {
    if (SIN_COPIA.includes(url.pathname)) return;
    const red = pedirYGuardar(peticion);
    // Aunque conteste con la copia, sigo vivo hasta guardar lo que llegue de la red.
    evento.waitUntil(red.catch(() => {}));
    evento.respondWith(primeroLaRed(peticion, red));
    return;
  }

  if (url.pathname.startsWith(FOTOS_TEMPORADA) || ILUSTRACIONES.includes(url.pathname)) {
    evento.respondWith(guardarFoto(peticion));
    return;
  }

  // Cualquier URL de la app (/ajustes, /producto/3…) es la misma index.html:
  // la sirvo y el router pinta la pantalla.
  const clave = peticion.mode === 'navigate' ? '/index.html' : peticion;
  evento.respondWith(desdeLaCache(clave, peticion));
});

// ============ Avisos Web Push (§7.2) ============

// Llega un aviso. El servidor manda siempre el mismo JSON, el de Declarative
// Web Push (R-04): { web_push: 8030, notification: { title, body, navigate,
// lang, tag } }. En iOS 18.4+, si yo no enseño el aviso a tiempo, lo enseña
// el sistema con ese JSON; en el resto de navegadores lo enseño yo.
self.addEventListener('push', (evento) => {
  let aviso = {};
  try {
    aviso = evento.data?.json().notification ?? {};
  } catch {
    // No es JSON: enseño un aviso genérico (userVisibleOnly obliga a enseñar algo).
  }
  evento.waitUntil(
    self.registration.showNotification(aviso.title || 'Stockpot', {
      body: aviso.body,
      tag: aviso.tag,
      lang: aviso.lang,
      icon: '/iconos/icono-192.png',
      data: { url: aviso.navigate },
    })
  );
});

// Tocan el aviso: abro su pantalla. Si la app ya está abierta, la traigo
// delante y navego; si no, abro una ventana nueva.
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil(abrirPantalla(evento.notification.data?.url));
});

/**
 * Abre una URL de la app. Solo del propio origen (SEC-06): si el aviso
 * trajera otra cosa, abro el inventario.
 * @param {unknown} url
 */
async function abrirPantalla(url) {
  let destino = new URL('/', self.location.origin);
  try {
    const pedida = new URL(String(url), self.location.origin);
    if (pedida.origin === self.location.origin) destino = pedida;
  } catch {
    // URL rota: me quedo con el inventario.
  }
  // Solo las ventanas que controlo: navigate() falla en las demás.
  const ventanas = await self.clients.matchAll({ type: 'window' });
  const abierta = ventanas.find((ventana) => new URL(ventana.url).origin === self.location.origin);
  if (abierta) {
    await abierta.focus();
    return abierta.navigate(destino.href);
  }
  return self.clients.openWindow(destino.href);
}

/**
 * Pido al servidor todos los archivos y los guardo. Si falla uno solo, la
 * instalación falla entera (mejor eso que una app a medias sin red).
 */
async function precachear() {
  const cache = await caches.open(VERSION);
  // cache: 'reload' → que me los dé el servidor, no la caché HTTP del navegador.
  await cache.addAll(ARCHIVOS.map((ruta) => new Request(ruta, { cache: 'reload' })));
  await self.skipWaiting();
}

/** Borro las cachés de versiones anteriores de la app y tomo el control. */
async function borrarVersionesViejas() {
  const nombres = await caches.keys();
  const viejas = nombres.filter((nombre) => nombre.startsWith('app-') && nombre !== VERSION);
  await Promise.all(viejas.map((nombre) => caches.delete(nombre)));
  await self.clients.claim();
}

/**
 * Primero la caché. Si el archivo no está, a la red.
 * @param {Request | string} clave Lo que busco en la caché.
 * @param {Request} peticion Lo que pido a la red si no está.
 * @returns {Promise<Response>}
 */
async function desdeLaCache(clave, peticion) {
  const cache = await caches.open(VERSION);
  const guardada = await cache.match(clave);
  return guardada ?? fetch(peticion);
}

/**
 * Una foto de temporada (D-66) o una ilustración de la landing (D-74): de la
 * caché si ya la tengo (las de ARCHIVOS, o una que ya se vio); si no, de la
 * red, y me guardo una copia para la próxima vez sin red. Las fotos no cambian sin cambiar VERSION, así que
 * no hace falta volver a pedirlas.
 * @param {Request} peticion
 * @returns {Promise<Response>}
 */
async function guardarFoto(peticion) {
  const cache = await caches.open(VERSION);
  const guardada = await cache.match(peticion);
  if (guardada) return guardada;
  const respuesta = await fetch(peticion);
  if (respuesta.ok) await cache.put(peticion, respuesta.clone());
  return respuesta;
}

/**
 * Pido a la red y, si va bien, guardo una copia de la respuesta.
 * @param {Request} peticion
 * @returns {Promise<Response>}
 */
async function pedirYGuardar(peticion) {
  const respuesta = await fetch(peticion);
  if (respuesta.ok) {
    const cache = await caches.open(CACHE_API);
    await cache.put(peticion, respuesta.clone());
  }
  return respuesta;
}

/**
 * Primero la red. Si falla, o tarda más de ESPERA_RED_MS, la última copia,
 * marcada con X-Desde-Cache. Si no tengo copia, espero a la red y que decida ella.
 * @param {Request} peticion
 * @param {Promise<Response>} red La petición que ya está en marcha.
 * @returns {Promise<Response>}
 */
async function primeroLaRed(peticion, red) {
  const cache = await caches.open(CACHE_API);
  const copia = await cache.match(peticion);
  if (!copia) return red;
  try {
    const respuesta = await Promise.race([red, esperar(ESPERA_RED_MS)]);
    if (respuesta) return respuesta;
  } catch {
    // Sin red: sigo con la copia.
  }
  return marcarComoCopia(copia);
}

/**
 * Una promesa que se cumple, sin valor, al cabo de ms milisegundos.
 * @param {number} ms
 * @returns {Promise<void>}
 */
function esperar(ms) {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

/**
 * Devuelvo la copia con la cabecera X-Desde-Cache: la fecha en que la dio el
 * servidor. Con ella, la franja del paso 3 dirá "datos de las 18:42".
 * @param {Response} copia
 * @returns {Response}
 */
function marcarComoCopia(copia) {
  const cabeceras = new Headers(copia.headers);
  cabeceras.set('X-Desde-Cache', copia.headers.get('Date') ?? '');
  return new Response(copia.body, { status: copia.status, statusText: copia.statusText, headers: cabeceras });
}