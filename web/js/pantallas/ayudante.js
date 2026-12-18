/**
 * @file Pantalla Ayudante (P-21, D-48, D-51): el chat con la IA. Una sola
 * conversación por persona. La respuesta llega a trozos (api.flujo) y las
 * propuestas salen como tarjetas que se guardan solo si las confirmo.
 *
 * Estados: la primera vez, el aviso de privacidad; vacía; con mensajes;
 * respondiendo; llena (40 preguntas); sin mensajes hoy (cuota).
 *
 * Fase 17 (D-64): arriba, sin IA, "Cocinando con lo que tienes · N
 * ingredientes" y chips con lo que caduca antes (tocarlos ESCRIBE la
 * pregunta); en el pie, sobre el área de texto, las preguntas rápidas
 * (tocarlas ENVÍA la pregunta y gasta un mensaje).
 */
import { usarPronto } from '/compartido/cocina.js';
import {
  CUOTA_CHAT_DIARIA,
  DIAS_CONVERSACION,
  MAX_CARACTERES_MENSAJE,
  MAX_PREGUNTAS_CONVERSACION,
} from '/compartido/constantes.js';
import { diasHasta } from '/compartido/fechas.js';
import { avisoCaducidad } from '/compartido/formato.js';
import { contarEvento } from '../analitica.js';
import { api, mensajeDeError } from '../api.js';
import { pedirAvisoPrivacidad } from '../componentes/avisoPrivacidad.js';
import { crearIcono } from '../componentes/iconos.js';
import { crearMensajeChat } from '../componentes/mensajeChat.js';
import { crearTarjetaHuecos } from '../componentes/tarjetaHuecos.js';
import { crearTarjetaReceta } from '../componentes/tarjetaReceta.js';
import {
  confirmar,
  crearAviso,
  crearCampo,
  crearCarga,
  crearSinConexion,
  crearVacio,
  elSvg,
  ponerCargando,
} from '../componentes/ui/index.js';
import { el } from '../dom.js';
import { entrar } from '../movimiento.js';
import { pensar } from '../reacciones.js';
import { tomarMensaje } from '../router.js';
import { cargarInventarioCompleto } from './receta.js';

/**
 * Las preguntas rápidas (D-64): lo que dice el botón y lo que se envía, una
 * frase entera para que el ayudante sepa qué le pido. Se ENVÍAN al tocarlas.
 */
const PREGUNTAS_RAPIDAS = Object.freeze([
  { etiqueta: '¿Qué hago en 20 minutos?', texto: '¿Qué puedo cocinar en 20 minutos con lo que tengo en casa?' },
  { etiqueta: 'Cocina con lo que caduca', texto: '¿Qué puedo cocinar con lo que me caduca pronto?' },
  { etiqueta: 'Una cena ligera', texto: 'Propónme una cena ligera para hoy con lo que tengo.' },
  { etiqueta: 'Planifica mi semana', texto: 'Planifica las comidas y cenas que tengo libres esta semana.' },
]);

/** Cuántas cosas que caducan enseño en la cabecera (D-64). */
const MAX_CHIPS_PRONTO = 5;

/**
 * "Caducado", "Hoy", "Mañana" o "En 3 días": corto, para un chip.
 * @param {string} fecha
 */
function cuandoCaduca(fecha) {
  const dias = diasHasta(fecha);
  if (dias < 0) return 'Caducado';
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return `En ${dias} días`;
}

/** El contador "1980 / 2000" sale a partir de aquí. */
const AVISAR_DESDE = 1800;

/** Si estoy a menos de esto del final, cuenta como "abajo" (la página me sigue). */
const MARGEN_ABAJO_PX = 120;

/** La flecha del botón Enviar (SVG propio, D-30). */
function crearIconoEnviar() {
  return elSvg(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: '24',
      height: '24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    elSvg('path', { d: 'M12 19V5M5 12l7-7 7 7' })
  );
}

/** ¿Estoy viendo el final de la página? */
function estaAbajo() {
  return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - MARGEN_ABAJO_PX;
}

/** Bajo al final de la página (al último mensaje). */
function bajar() {
  window.scrollTo(0, document.documentElement.scrollHeight);
}

/**
 * "Te quedan 27 mensajes hoy."
 * @param {number} quedan
 * @returns {string}
 */
function textoCuota(quedan) {
  if (quedan === 0) return `Has usado los ${CUOTA_CHAT_DIARIA} mensajes de hoy. Mañana podrás seguir.`;
  if (quedan === 1) return 'Te queda 1 mensaje hoy.';
  return `Te quedan ${quedan} mensajes hoy.`;
}

/** @returns {import('../router.js').Vista} */
export function pantallaAyudante() {
  // "Cocina con lo que tengo" (Inventario, D-61) me deja una pregunta para
  // escribirla en el área de texto. NO la envío: lo decide la persona.
  const mensaje = tomarMensaje();
  const preguntaInicial = typeof mensaje?.pregunta === 'string' ? mensaje.pregunta.slice(0, MAX_CARACTERES_MENSAJE) : '';
  /** @type {{ avisoAceptado: boolean, mensajes: any[], preguntas: number, quedanHoy: number } | null} */
  let datos = null;
  let respondiendo = false;
  /** El inventario para las tarjetas de receta: lo pido la primera vez que hace falta. */
  let inventario = null;

  const zona = el('div', { class: 'chat' });
  const lista = el('div', { class: 'chat__mensajes' });
  const zonaAviso = el('div');
  // "Respuesta lista" para el lector. El texto que llega a trozos NO se
  // anuncia: lo leería palabra a palabra.
  const anuncio = el('p', { class: 'solo-lector', role: 'status' });
  // Las preguntas rápidas (D-64) sustituyen a los ejemplos que había aquí.
  const vacio = crearVacio({
    titulo: 'Pregúntame lo que quieras de cocina',
    descripcion:
      'Puedo ver tu inventario, tus recetas y tu semana, y proponerte recetas y platos. Nada se guarda sin que lo confirmes.',
  });
  // La cabecera de contexto (D-64): la relleno cuando llega el inventario.
  // Un div y no una región: si el inventario no carga se queda vacío.
  const contexto = el('div', { class: 'chat__contexto' });

  // La cabecera: "Nueva conversación", solo si hay algo que borrar. Solo el
  // icono (D-55); el nombre va en aria-label y en title (al pasar el ratón).
  const botonNueva = el(
    'button',
    {
      class: 'boton-icono',
      type: 'button',
      'aria-label': 'Nueva conversación',
      title: 'Nueva conversación',
      hidden: true,
      'data-escribe': true,
      onclick: nuevaConversacion,
    },
    crearIcono('nuevaConversacion')
  );

  // El pie: el área de texto, Enviar y lo que me queda hoy.
  const ranura = el('div', { class: 'pie__ranura' });
  const campo = crearCampo({
    etiqueta: 'Escribe tu pregunta',
    nombre: 'pregunta',
    elemento: 'textarea',
    // Intro hace un salto de línea (en el iPhone no hay Mayús + Intro cómodo):
    // se envía con el botón.
    atributos: { rows: 1, maxlength: MAX_CARACTERES_MENSAJE, oninput: alEscribir },
  });
  const area = campo.querySelector('textarea');
  area.value = preguntaInicial;
  const botonEnviar = el(
    'button',
    { class: 'boton boton--primario chat__enviar', type: 'submit', 'aria-label': 'Enviar', 'data-escribe': true },
    crearIconoEnviar()
  );
  const cuota = el('p', { class: 'tono--tenue texto--pequeno' });
  const contador = el('p', { class: 'tono--tenue texto--pequeno', hidden: true });
  // Las preguntas rápidas (D-64): una fila que se desliza, sobre el área de texto.
  const botonesRapidos = PREGUNTAS_RAPIDAS.map(({ etiqueta, texto }) =>
    el('button', { class: 'chip chip--boton chip--rapida', type: 'button', 'data-escribe': true, onclick: () => enviar(texto, { desdeArea: false }) }, etiqueta)
  );
  const rapidas = el('div', { class: 'fila-chips chat__rapidas', role: 'group', 'aria-label': 'Preguntas rápidas' }, botonesRapidos);
  const pieChat = el(
    'div',
    { class: 'chat__pie' },
    rapidas,
    el('form', { class: 'chat__formulario', novalidate: true, onsubmit: alEnviar }, campo, botonEnviar),
    el('div', { class: 'chat__bajo' }, cuota, contador)
  );
  const botonEmpezar = el('button', { class: 'boton boton--primario', type: 'button', onclick: abrirAviso }, 'Ver el aviso');

  /**
   * Pido la conversación y la pinto entera.
   * @param {string} [mensaje] Un aviso que enseñar al terminar (tras recargar por una tarjeta usada).
   */
  async function cargar(mensaje) {
    if (!datos) zona.replaceChildren(crearCarga('Cargando la conversación…'));
    try {
      datos = await api.get('/chat');
    } catch (error) {
      ranura.replaceChildren();
      botonNueva.hidden = true;
      zona.replaceChildren(
        error.codigo === 'SIN_CONEXION'
          ? crearSinConexion(() => cargar())
          : crearAviso({
              mensaje: mensajeDeError(error, 'No se ha podido cargar la conversación.'),
              accion: el('button', { class: 'boton boton--secundario boton--ajustado', type: 'button', onclick: () => cargar() }, 'Reintentar'),
            })
      );
      return;
    }
    pintar();
    // La primera vez, el aviso sale solo al entrar (luego, con "Ver el aviso").
    if (!datos.avisoAceptado && !mensaje) abrirAviso();
    if (mensaje) zonaAviso.replaceChildren(crearAviso({ tipo: 'aviso', mensaje }));
    // Si todavía no estoy en la página (el router espera a mis datos para
    // animar), no bajo: movería la pantalla de antes. Ya me baja él
    // (abrirAbajo).
    if (zona.isConnected) bajar();
  }

  // Al abrir, sigo el final mientras llega lo que falta: la cabecera de
  // contexto y las tarjetas piden el inventario aparte y, al llegar,
  // empujan los mensajes hacia abajo. ResizeObserver me avisa cada vez que
  // cambia la altura de la conversación. Lo suelto en cuanto la persona
  // toca la pantalla, usa la rueda o el teclado: desde ahí manda ella.
  let pegadoAbajo = true;
  const seguirAbajo = new ResizeObserver(() => {
    if (pegadoAbajo && zona.isConnected) bajar();
  });
  seguirAbajo.observe(zona);
  const EVENTOS_SOLTAR = ['pointerdown', 'wheel', 'keydown'];
  function soltar() {
    pegadoAbajo = false;
    seguirAbajo.disconnect();
    for (const evento of EVENTOS_SOLTAR) window.removeEventListener(evento, soltar);
  }
  for (const evento of EVENTOS_SOLTAR) window.addEventListener(evento, soltar, { passive: true });

  /** Pinto la conversación de `datos` (o el aviso de privacidad). */
  function pintar() {
    if (!datos.avisoAceptado) {
      zona.replaceChildren(crearAvisoPrivacidad());
      ranura.replaceChildren(botonEmpezar);
      botonNueva.hidden = true;
      return;
    }
    lista.replaceChildren(
      ...datos.mensajes.map(
        (mensaje) =>
          crearMensajeChat({
            rol: mensaje.rol,
            texto: mensaje.texto,
            tarjetas: mensaje.tarjetas.map(crearTarjeta).filter(Boolean),
          }).elemento
      )
    );
    zonaAviso.replaceChildren();
    zona.replaceChildren(contexto, vacio, lista, zonaAviso, anuncio);
    pintarContexto();
    actualizar();
  }

  /** El inventario de la casa, pedido una sola vez (la cabecera y las tarjetas). */
  function pedirInventario() {
    inventario ??= cargarInventarioCompleto().catch(() => null);
    return inventario;
  }

  /**
   * "Cocinando con lo que tienes · 10 ingredientes" y los chips de lo que
   * caduca antes. Sin IA: es el inventario de siempre. Tocar un chip escribe
   * "¿Qué puedo cocinar con espinacas?" en el área, sin enviarla.
   */
  async function pintarContexto() {
    const datosCasa = await pedirInventario();
    if (!datosCasa) {
      contexto.replaceChildren();
      return;
    }
    const cuantos = datosCasa.productos.filter((producto) => producto.cantidad > 0).length + datosCasa.tuppers.length;
    if (cuantos === 0) {
      contexto.replaceChildren(
        el('p', { class: 'chat__contexto-titulo' }, 'Tu inventario está vacío: dime qué tienes y te ayudo.')
      );
      return;
    }
    // Sin repetir nombres: dos paquetes de "Pechuga de pollo" son un chip (el
    // que antes caduca: usarPronto() ya los da por fecha).
    const vistos = new Set();
    const pronto = usarPronto(datosCasa.productos, datosCasa.tuppers)
      .filter((cosa) => {
        const clave = (cosa.tipo === 'producto' ? cosa.producto : cosa.tupper).nombre.toLocaleLowerCase('es');
        if (vistos.has(clave)) return false;
        vistos.add(clave);
        return true;
      })
      .slice(0, MAX_CHIPS_PRONTO);
    const chips = pronto.map((cosa) => {
      const { nombre } = cosa.tipo === 'producto' ? cosa.producto : cosa.tupper;
      const { tono } = avisoCaducidad(cosa.fecha);
      return el(
        'button',
        {
          class: `chip chip--boton chip--${tono}`,
          type: 'button',
          onclick: () => escribirPregunta(`¿Qué puedo cocinar con ${nombre.toLocaleLowerCase('es')}?`),
        },
        `${nombre} · ${cuandoCaduca(cosa.fecha)}`
      );
    });
    contexto.replaceChildren(
      el(
        'p',
        { class: 'chat__contexto-titulo' },
        'Cocinando con lo que tienes ',
        el('span', { class: 'tono--tenue' }, el('span', { 'aria-hidden': 'true' }, '·'), ` ${cuantos === 1 ? '1 ingrediente' : `${cuantos} ingredientes`}`)
      ),
      ...(chips.length > 0 ? [el('div', { class: 'fila-chips', role: 'group', 'aria-label': 'Lo que caduca antes' }, chips)] : [])
    );
  }

  /** Lo que cambia con el estado: el vacío, "Nueva conversación" y el pie. */
  function actualizar() {
    const hayMensajes = lista.childElementCount > 0;
    vacio.hidden = hayMensajes;
    botonNueva.hidden = !hayMensajes;
    botonNueva.disabled = respondiendo;

    if (datos.preguntas >= MAX_PREGUNTAS_CONVERSACION) {
      ranura.replaceChildren(
        el(
          'div',
          { class: 'chat__llena' },
          el('p', {}, 'Esta conversación ha llegado al máximo.'),
          el('button', { class: 'boton boton--primario', type: 'button', 'data-escribe': true, onclick: nuevaConversacion }, 'Nueva conversación')
        )
      );
      return;
    }
    if (ranura.firstChild !== pieChat) {
      ranura.replaceChildren(pieChat);
      // Si el área ya trae texto (la pregunta de "Cocina con lo que tengo"),
      // ajusto su altura ahora que está puesta.
      if (area.value) alEscribir();
    }
    area.disabled = respondiendo;
    botonEnviar.disabled = respondiendo || datos.quedanHoy === 0;
    // Las preguntas rápidas se envían: sin mensajes hoy no salen, y mientras
    // responde, quietas.
    rapidas.hidden = datos.quedanHoy === 0;
    for (const boton of botonesRapidos) boton.disabled = respondiendo;
    botonEnviar.setAttribute('aria-label', respondiendo ? 'Respondiendo…' : 'Enviar');
    cuota.textContent = respondiendo ? 'Respondiendo…' : textoCuota(datos.quedanHoy);
  }

  /**
   * La tarjeta de una propuesta, con lo que hace al guardar y descartar.
   * @param {import('../componentes/tarjetaReceta.js').TarjetaChat} tarjeta
   * @returns {HTMLElement | null}
   */
  function crearTarjeta(tarjeta) {
    const ruta = `/chat/tarjetas/${encodeURIComponent(tarjeta.id)}`;
    const acciones = {
      guardar: (cuerpo = {}) => api.post(`${ruta}/guardar`, cuerpo),
      descartar: () => api.post(`${ruta}/descartar`),
      alCambiar: (mensaje) => cargar(mensaje),
    };
    if (tarjeta.tipo === 'huecos') return crearTarjetaHuecos({ tarjeta, ...acciones });
    if (!tarjeta.propuesta) return null;
    return crearTarjetaReceta({ tarjeta, inventario: pedirInventario(), ...acciones });
  }

  /**
   * La primera vez (SEC-04), mientras no lo acepte: lo que se ve detrás de
   * la ventana del aviso, o si digo "Ahora no".
   */
  function crearAvisoPrivacidad() {
    return el(
      'p',
      { class: 'tono--tenue' },
      'Para hablar con el ayudante tienes que aceptar antes el aviso de privacidad.'
    );
  }

  /** La ventana del aviso: qué se envía a Anthropic y cuánto se guarda. */
  async function abrirAviso() {
    const aceptado = await pedirAvisoPrivacidad({
      titulo: 'Antes de empezar',
      parrafos: [
        'Tus mensajes, y lo que el ayudante lea de tu inventario, tus recetas y tu plan, se envían a Anthropic (la empresa de Claude) para responderte.',
        `La conversación se guarda ${DIAS_CONVERSACION} días y solo la ves tú.`,
      ],
      aceptar: () => api.post('/chat/aviso-aceptado'),
    });
    // Si me he ido (a /privacidad), esta pantalla ya no está: no pinto nada.
    if (!aceptado || !zona.isConnected) return;
    datos.avisoAceptado = true;
    pintar();
    area.focus();
  }

  /** El área crece con el texto (hasta 4 líneas, lo limita el CSS) y el contador. */
  function alEscribir() {
    // Fuera de la página no se puede medir (scrollHeight da 0): la ajusto
    // cuando la pongo (actualizar() o alMostrar).
    if (area.isConnected) {
      area.style.height = 'auto';
      area.style.height = `${area.scrollHeight + 2}px`;
    }
    const largo = area.value.length;
    contador.hidden = largo < AVISAR_DESDE;
    contador.textContent = `${largo} / ${MAX_CARACTERES_MENSAJE}`;
  }

  /**
   * Escribo una pregunta en el área, sin enviarla (los chips de lo que
   * caduca). El foco va al área: la persona la termina o la envía.
   * @param {string} texto
   */
  function escribirPregunta(texto) {
    area.value = texto;
    alEscribir();
    area.focus();
  }

  /** @param {SubmitEvent} evento */
  function alEnviar(evento) {
    evento.preventDefault();
    const texto = area.value.trim();
    if (texto === '') {
      area.focus();
      return;
    }
    enviar(texto);
  }

  /**
   * Envío la pregunta y pinto la respuesta según llega.
   * @param {string} texto
   * @param {{ desdeArea?: boolean }} [opciones] desdeArea: false en las
   *   preguntas rápidas. Entonces no borro el área: puede que estuvieras
   *   escribiendo otra cosa.
   */
  async function enviar(texto, { desdeArea = true } = {}) {
    if (respondiendo) return;
    respondiendo = true;
    // Tu avatar de la cabecera "piensa" mientras el Ayudante responde (D-56).
    pensar(true);
    zonaAviso.replaceChildren();
    anuncio.textContent = '';

    const mio = crearMensajeChat({ rol: 'tu', texto });
    const suyo = crearMensajeChat({ rol: 'ayudante', esperando: true });
    suyo.ponerEstado('Pensando…');
    // Tu pregunta y el "Pensando…" entran con su animación (D-56).
    lista.append(entrar(mio.elemento), entrar(suyo.elemento));
    if (desdeArea) {
      area.value = '';
      alEscribir();
    }
    actualizar();
    bajar();

    // ¿Ha llegado ya algo? Si la conexión se corta DESPUÉS, puede que el
    // servidor sí haya guardado la respuesta.
    let empezado = false;
    try {
      await api.flujo('/chat/mensajes', { texto }, (evento) => {
        empezado = true;
        // Solo bajo si ya estaba abajo: si he subido a leer, no me muevo.
        const abajo = estaAbajo();
        if (evento.tipo === 'texto') {
          suyo.agregarTexto(evento.texto);
        } else if (evento.tipo === 'herramienta') {
          suyo.ponerEstado(evento.texto);
        } else if (evento.tipo === 'tarjeta') {
          const tarjeta = crearTarjeta(evento.tarjeta);
          if (tarjeta) suyo.agregarTarjeta(tarjeta);
        } else if (evento.tipo === 'fin') {
          datos.quedanHoy = evento.quedanHoy;
          datos.preguntas = evento.preguntas;
        }
        if (abajo) bajar();
      });
      suyo.terminar();
      anuncio.textContent = 'Respuesta lista';
      contarEvento('mensaje_ayudante');
    } catch (error) {
      suyo.terminar();
      respondiendo = false;
      falloAlEnviar(error, texto, mio, suyo, empezado);
    } finally {
      respondiendo = false;
      pensar(false);
      if (datos) actualizar();
    }
  }

  /**
   * Ha fallado el envío. Salvo si se ha cortado la red a medias, el servidor
   * NO ha guardado nada: quito los dos mensajes y te devuelvo el texto.
   * @param {import('../api.js').ErrorApi} error
   * @param {string} texto
   * @param {import('../componentes/mensajeChat.js').MensajeChat} mio
   * @param {import('../componentes/mensajeChat.js').MensajeChat} suyo
   * @param {boolean} empezado
   */
  function falloAlEnviar(error, texto, mio, suyo, empezado) {
    // Te devuelvo lo que habías escrito (si no has empezado a escribir otra cosa).
    if (area.value === '') area.value = texto;
    alEscribir();
    // Cortado por el camino: no sé si se ha guardado. Recargo y lo digo.
    if (error.estado === 0 && empezado) {
      cargar('Se ha cortado la conexión mientras respondía. Si no ves la respuesta, vuelve a preguntar.');
      return;
    }
    if (error.codigo === 'AVISO_CHAT_PENDIENTE') {
      cargar();
      return;
    }
    mio.elemento.remove();
    suyo.elemento.remove();

    if (error.codigo === 'CUOTA_IA') datos.quedanHoy = 0;
    if (error.codigo === 'CONVERSACION_LLENA') datos.preguntas = MAX_PREGUNTAS_CONVERSACION;
    // Un error del ayudante que no se puede reintentar (rechazo, no ha
    // podido terminar) sí gasta el mensaje.
    if (error.estado === 200 && !error.reintentable) datos.quedanHoy = Math.max(0, datos.quedanHoy - 1);

    // Los del servidor que se pueden reintentar devuelven el mensaje (D-47).
    const devuelto = error.reintentable && error.estado !== 0 ? ' No se ha gastado el mensaje.' : '';
    zonaAviso.replaceChildren(
      crearAviso({
        // El tope de toda la app (D-85), en amarillo: no es un fallo tuyo.
        tipo: error.codigo === 'TOPE_IA' ? 'aviso' : 'error',
        mensaje: `${error.message}${devuelto}`,
        accion:
          error.reintentable &&
          el(
            'button',
            {
              class: 'boton boton--secundario boton--ajustado',
              type: 'button',
              'data-escribe': true,
              onclick: () => {
                area.value = '';
                enviar(texto);
              },
            },
            'Reintentar'
          ),
      })
    );
  }

  async function nuevaConversacion() {
    const empezar = await confirmar({
      titulo: 'Nueva conversación',
      texto: '¿Empezar una conversación nueva? La de ahora se borrará y no se puede recuperar.',
      textoConfirmar: 'Empezar de nuevo',
      peligroso: true,
    });
    if (!empezar) return;
    try {
      await api.borrar('/chat');
    } catch (error) {
      zonaAviso.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, 'No se ha podido borrar la conversación.') }));
      return;
    }
    datos.mensajes = [];
    datos.preguntas = 0;
    pintar();
    area.focus();
  }

  cargar();
  return {
    titulo: 'Ayudante',
    contenido: zona,
    accion: botonNueva,
    pie: [ranura],
    // Se abre en el último mensaje (el router me pone abajo al ponerme).
    abrirAbajo: true,
    // La altura del área depende de su texto, y solo se puede medir con la
    // pantalla ya puesta: si trae texto, la ajusto aquí.
    alMostrar: () => {
      if (area.value) alEscribir();
    },
    // Si me voy sin haber tocado nada, dejo de seguir el final.
    alSalir: soltar,
  };
}
