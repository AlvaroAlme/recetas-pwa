/**
 * @file Arranque del navegador: aquí digo qué pantalla va en cada URL.
 * También registro el Service Worker (sw.js), que guarda la app para abrirla sin red.
 */
import { RECETAS_TIPICAS } from '/compartido/recetasTipicas.js';
import { decisionAnalitica, guardarDecisionAnalitica, iniciarAnalitica } from './analitica.js';
import { api, ErrorApi } from './api.js';
import { escucharInstalacion, estaInstalada } from './avisos.js';
import { pedirAvisoAnalitica } from './componentes/avisoAnalitica.js';
import { iniciarConexion } from './conexion.js';
import { iniciarGestoAtras } from './gestoAtras.js';
import { logError } from './log.js';
import { iniciarRouter } from './router.js';
import { ponerUsuario, usuarioSabido } from './yo.js';

/**
 * Una pantalla que se descarga la primera vez que se abre (D-83). Antes
 * importaba aquí las 38 y la landing esperaba a unos 95 archivos de JS para
 * pintar nada. El Service Worker las sigue guardando todas (ARCHIVOS), así
 * que sin red abren igual.
 * @param {() => Promise<Record<string, Function>>} cargar El import() de su archivo.
 * @param {string} nombre La función de la pantalla que exporta ese archivo.
 * @returns {(datos?: object) => Promise<import('./router.js').Vista>}
 */
function perezosa(cargar, nombre) {
  return async (datos) => (await cargar())[nombre](datos);
}

const pantallaAyudante = perezosa(() => import('./pantallas/ayudante.js'), 'pantallaAyudante');
const pantallaBienvenida = perezosa(() => import('./pantallas/bienvenida.js'), 'pantallaBienvenida');
const pantallaBorrarCuenta = perezosa(() => import('./pantallas/borrarCuenta.js'), 'pantallaBorrarCuenta');
const pantallaCocinando = perezosa(() => import('./pantallas/cocinando.js'), 'pantallaCocinando');
const pantallaCocinar = perezosa(() => import('./pantallas/cocinar.js'), 'pantallaCocinar');
const pantallaConfirmarEmail = perezosa(() => import('./pantallas/confirmarEmail.js'), 'pantallaConfirmarEmail');
const pantallaEditarReceta = perezosa(() => import('./pantallas/editarReceta.js'), 'pantallaEditarReceta');
const pantallaEntrar = perezosa(() => import('./pantallas/entrar.js'), 'pantallaEntrar');
const pantallaInicio = perezosa(() => import('./pantallas/inicio.js'), 'pantallaInicio');
const pantallaInventario = perezosa(() => import('./pantallas/inventario.js'), 'pantallaInventario');
const pantallaLanding = perezosa(() => import('./pantallas/landing.js'), 'pantallaLanding');
const pantallaInvitar = perezosa(() => import('./pantallas/invitar.js'), 'pantallaInvitar');
const pantallaLista = perezosa(() => import('./pantallas/lista.js'), 'pantallaLista');
const pantallaNoExiste = perezosa(() => import('./pantallas/noExiste.js'), 'pantallaNoExiste');
const pantallaPerfil = perezosa(() => import('./pantallas/perfil.js'), 'pantallaPerfil');
const pantallaPerfilAvisos = perezosa(() => import('./pantallas/perfilAvisos.js'), 'pantallaPerfilAvisos');
const pantallaPerfilDatos = perezosa(() => import('./pantallas/perfilDatos.js'), 'pantallaPerfilDatos');
const pantallaPerfilHogar = perezosa(() => import('./pantallas/perfilHogar.js'), 'pantallaPerfilHogar');
const pantallaPerfilAlimentacion = perezosa(() => import('./pantallas/perfilAlimentacion.js'), 'pantallaPerfilAlimentacion');
const pantallaPerfilIa = perezosa(() => import('./pantallas/perfilIa.js'), 'pantallaPerfilIa');
const pantallaPerfilSeguridad = perezosa(() => import('./pantallas/perfilSeguridad.js'), 'pantallaPerfilSeguridad');
const pantallaPlanDia = perezosa(() => import('./pantallas/planDia.js'), 'pantallaPlanDia');
const pantallaPlanificarHueco = perezosa(() => import('./pantallas/planificarHueco.js'), 'pantallaPlanificarHueco');
const pantallaPrivacidad = perezosa(() => import('./pantallas/privacidad.js'), 'pantallaPrivacidad');
const pantallaCondiciones = perezosa(() => import('./pantallas/condiciones.js'), 'pantallaCondiciones');
const pantallaProducto = perezosa(() => import('./pantallas/producto.js'), 'pantallaProducto');
const pantallaProductosTemporada = perezosa(() => import('./pantallas/productosTemporada.js'), 'pantallaProductosTemporada');
const pantallaReceta = perezosa(() => import('./pantallas/receta.js'), 'pantallaReceta');
const pantallaRecetaTipica = perezosa(() => import('./pantallas/recetaTipica.js'), 'pantallaRecetaTipica');
const pantallaRecetarioTipico = perezosa(() => import('./pantallas/recetarioTipico.js'), 'pantallaRecetarioTipico');
const pantallaRecetas = perezosa(() => import('./pantallas/recetas.js'), 'pantallaRecetas');
const pantallaRecuperar = perezosa(() => import('./pantallas/recuperar.js'), 'pantallaRecuperar');
const pantallaRegistro = perezosa(() => import('./pantallas/registro.js'), 'pantallaRegistro');
const pantallaRestablecer = perezosa(() => import('./pantallas/restablecer.js'), 'pantallaRestablecer');
const pantallaSemana = perezosa(() => import('./pantallas/semana.js'), 'pantallaSemana');
const pantallaTemporada = perezosa(() => import('./pantallas/temporada.js'), 'pantallaTemporada');
const pantallaTicket = perezosa(() => import('./pantallas/ticket.js'), 'pantallaTicket');
const pantallaTupper = perezosa(() => import('./pantallas/tupper.js'), 'pantallaTupper');
const pantallaUnirse = perezosa(() => import('./pantallas/unirse.js'), 'pantallaUnirse');

/** Un id de la URL tiene que ser un entero positivo, como en el servidor. */
const ES_ID = /^[1-9]\d*$/;

/**
 * Lo que sale en "/" (D-71). Con sesión, Inicio. Sin sesión, la landing,
 * que es para quien aún no conoce Stockpot. Si la app está instalada no la
 * enseño nunca: quien la instaló ya la conoce, y sin sesión le toca Entrar
 * (eso lo hace Inicio solo, con el 401 de siempre).
 * @returns {Promise<import('./router.js').Vista>}
 */
async function pantallaPortada() {
  if (!usuarioSabido() && !estaInstalada()) {
    try {
      // irAEntrar: false, porque aquí el 401 no es un error: es la respuesta
      // a "¿hay sesión?". Si no lo apago, api.js me llevaría a /entrar.
      ponerUsuario((await api.get('/yo', { irAEntrar: false })).usuario);
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 401) return pantallaLanding();
      // Sin conexión u otro fallo: sigo con Inicio, que ya sabe qué hacer.
    }
  }
  return pantallaInicio();
}

// Antes que el router: Google queda denegado por defecto antes de la primera visita (D-82).
iniciarAnalitica();
iniciarConexion();
// Antes que el router: "beforeinstallprompt" puede llegar nada más cargar.
escucharInstalacion();
iniciarRouter({
  rutas: [
    // Públicas: no hace falta sesión.
    { patron: '/entrar', publica: true, pantalla: pantallaEntrar },
    { patron: '/registro', publica: true, pantalla: pantallaRegistro },
    { patron: '/privacidad', publica: true, pantalla: pantallaPrivacidad },
    { patron: '/condiciones', publica: true, pantalla: pantallaCondiciones },
    // "¿Has olvidado la contraseña?" (D-53). /restablecer la abre el enlace del correo.
    { patron: '/recuperar', publica: true, pantalla: pantallaRecuperar },
    { patron: '/restablecer', publica: true, pantalla: pantallaRestablecer },
    // "Cambiar email" (D-53): la abre el enlace que llega al email nuevo.
    { patron: '/confirmar-email', publica: true, pantalla: pantallaConfirmarEmail },
    // Privadas: si no hay sesión, la API da 401 y api.js lleva a /entrar.
    // Inicio (P-32, D-62): la portada "Hoy". El inventario completo, en su pestaña.
    // Sin sesión y sin instalar, en "/" sale la landing (P-36, D-71).
    { patron: '/', pestana: '/', pantalla: pantallaPortada },
    { patron: '/inventario', pestana: '/inventario', pantalla: pantallaInventario },
    // La lista de la compra del hogar (P-30, D-54): quinta pestaña.
    { patron: '/lista', pestana: '/lista', pantalla: pantallaLista },
    // Perfil (P-16) y sus apartados (D-52): se abren con el avatar de la cabecera.
    { patron: '/perfil', pantalla: pantallaPerfil },
    { patron: '/perfil/datos', pantalla: pantallaPerfilDatos },
    { patron: '/perfil/seguridad', pantalla: pantallaPerfilSeguridad },
    { patron: '/perfil/hogar', pantalla: pantallaPerfilHogar },
    { patron: '/perfil/avisos', pantalla: pantallaPerfilAvisos },
    { patron: '/perfil/alimentacion', pantalla: pantallaPerfilAlimentacion },
    { patron: '/perfil/ia', pantalla: pantallaPerfilIa },
    // Antes era Ajustes: avisos y enlaces viejos llegan a Perfil.
    { patron: '/ajustes', redirigir: '/perfil', pantalla: pantallaPerfil },
    // El chat con la IA (P-21, D-51).
    { patron: '/ayudante', pestana: '/ayudante', pantalla: pantallaAyudante },
    { patron: '/recetas', pestana: '/recetas', pantalla: pantallaRecetas },
    // La semana de hoy, o la que empieza en ese lunes (la pantalla comprueba la fecha, D-50).
    { patron: '/semana', pestana: '/semana', pantalla: pantallaSemana },
    { patron: '/semana/:lunes', pestana: '/semana', pantalla: pantallaSemana },
    { patron: '/bienvenida', pantalla: pantallaBienvenida },
    { patron: '/hogar/invitar', pantalla: pantallaInvitar },
    { patron: '/hogar/unirse', pantalla: pantallaUnirse },
    { patron: '/cuenta/borrar', pantalla: pantallaBorrarCuenta },
    // "nuevo" va antes que ":id": si no, "nuevo" se tomaría por un id.
    { patron: '/producto/nuevo', pantalla: pantallaProducto },
    { patron: '/producto/:id', pantalla: pantallaProducto, validar: ({ id }) => ES_ID.test(id) },
    { patron: '/tupper/nuevo', pantalla: pantallaTupper },
    { patron: '/tupper/:id', pantalla: pantallaTupper, validar: ({ id }) => ES_ID.test(id) },
    { patron: '/ticket', pantalla: pantallaTicket },
    // Igual con las recetas: "nueva" antes que ":id" (P-20).
    { patron: '/receta/nueva', pantalla: pantallaEditarReceta },
    { patron: '/receta/:id', pantalla: pantallaReceta, validar: ({ id }) => ES_ID.test(id) },
    { patron: '/receta/:id/editar', pantalla: pantallaEditarReceta, validar: ({ id }) => ES_ID.test(id) },
    { patron: '/receta/:id/cocinando', pantalla: pantallaCocinando, validar: ({ id }) => ES_ID.test(id) },
    // "La he cocinado": ?receta=3 (la pantalla comprueba el id, P-12).
    { patron: '/cocinar', pantalla: pantallaCocinar },
    // Plan del día (P-15, lo abre el aviso) y Planificar hueco (P-14): /plan/2026-11-24
    // y /plan/2026-11-24/cena. Cada pantalla comprueba la fecha (y el tipo).
    { patron: '/plan/:fecha', pantalla: pantallaPlanDia },
    { patron: '/plan/:fecha/:tipo', pantalla: pantallaPlanificarHueco },
    // Temporada (fase 19, D-66): se llega desde la tarjeta de Inicio.
    { patron: '/temporada', pantalla: pantallaTemporada },
    { patron: '/temporada/productos', pantalla: pantallaProductosTemporada },
    { patron: '/temporada/recetas', pantalla: pantallaRecetarioTipico },
    // Object.hasOwn y no "in": así "toString" o "constructor" no valen como clave.
    { patron: '/temporada/recetas/:clave', pantalla: pantallaRecetaTipica, validar: ({ clave }) => Object.hasOwn(RECETAS_TIPICAS, clave) },
  ],
  noExiste: pantallaNoExiste,
});

// Si no ha contestado (o hace más de 24 meses), pregunto por las estadísticas
// al abrir la app, en cualquier pantalla menos en /privacidad, que tiene su
// interruptor (P-38, D-82). Cerrar sin decidir no guarda nada: sale otra vez.
if (decisionAnalitica() === null && location.pathname !== '/privacidad') {
  pedirAvisoAnalitica().then((decision) => {
    if (decision) guardarDecisionAnalitica(decision);
  });
}

// Los navegadores antiguos no tienen Service Worker: la app funciona igual, pero sin red no abre.
if ('serviceWorker' in navigator) {
  // ¿Me controlaba ya un Service Worker al abrir? Si sí, cuando llegue uno
  // nuevo recargo para usar su código. Si no (la primera visita), no hace
  // falta: lo que tengo ya es lo último.
  const habiaUno = Boolean(navigator.serviceWorker.controller);
  let recargando = false;

  navigator.serviceWorker.register('/sw.js').then(
    (registro) => {
      // La app instalada en el iPhone casi nunca se cierra del todo: al volver
      // del segundo plano no se carga de nuevo, así que tampoco busca versión
      // nueva. Se lo pido yo cada vez que vuelve a verse (2026-11-18).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registro.update().catch(() => {});
      });
    },
    (error) => logError('No se ha podido registrar el Service Worker', error)
  );

  // El Service Worker nuevo ha tomado el control (skipWaiting + claim en
  // sw.js), pero esta página sigue con el código viejo cargado: recargo una
  // vez y ya va con el nuevo. Antes había que abrir la app dos veces.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaUno || recargando) return;
    recargando = true;
    location.reload();
  });
}

// En el iPhone, Safari no aplica :active (el botón que se hunde al pulsarlo,
// D-56) si la página no escucha los toques. Con este escuchador vacío, sí.
document.addEventListener('touchstart', () => {}, { passive: true });

// En la app instalada, iOS no tiene gesto de "atrás": deslizar desde el
// borde izquierdo vuelve atrás (gestoAtras.js, D-56).
iniciarGestoAtras();
