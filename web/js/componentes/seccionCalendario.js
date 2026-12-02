/**
 * @file Sección "Calendario" de Perfil › Hogar (P-24, fase 20, D-67): pegar
 * la dirección iCal privada de Google Calendar, ver si está conectado y
 * cuándo se sincronizó, "Sincronizar ahora", "Quitar el calendario" y las
 * horas de comer de la casa.
 *
 * La dirección NUNCA vuelve del servidor: con calendario solo sé que está
 * conectado. Por eso, al conectar, vacío el campo y paso al otro estado.
 */
import { validarFranjas } from '/compartido/horas.js';
import { SEMANAS_CALENDARIO } from '/compartido/constantes.js';
import { MESES } from '/compartido/plan.js';
import { api, mensajeDeError } from '../api.js';
import { confirmar, crearAviso, crearCampo, leerCampo, ponerCargando, ponerErrorCampo } from './ui/index.js';
import { el } from '../dom.js';

/** Lo que digo bajo "Calendario conectado" si la última vez falló (el código lo da el servidor). */
const MOTIVOS = {
  SIN_RESPUESTA: 'La última vez Google no respondió. Se volverá a intentar al abrir Semana.',
  NO_ENCONTRADO: 'Google ya no encuentra tu calendario: puede que se haya cambiado la dirección secreta. Quítalo y pega la nueva.',
  NO_ES_CALENDARIO: 'En esa dirección ya no hay un calendario. Quítalo y pega la dirección de nuevo.',
  DEMASIADO_GRANDE: 'Tu calendario es demasiado grande para leerlo.',
  CLAVE: 'No se puede leer la dirección guardada. Quita el calendario y vuelve a pegarla.',
};

/**
 * "hace un momento", "hace 5 minutos", "hoy a las 9:30", "el 3 de diciembre a las 9:30".
 * @param {string} iso
 * @param {Date} [ahora]
 */
export function textoHace(iso, ahora = new Date()) {
  const fecha = new Date(iso);
  const minutos = Math.round((ahora.getTime() - fecha.getTime()) / 60_000);
  if (minutos < 1) return 'hace un momento';
  if (minutos < 60) return minutos === 1 ? 'hace 1 minuto' : `hace ${minutos} minutos`;
  const hora = `${fecha.getHours()}:${String(fecha.getMinutes()).padStart(2, '0')}`;
  if (fecha.toDateString() === ahora.toDateString()) return `hoy a las ${hora}`;
  return `el ${fecha.getDate()} de ${MESES[fecha.getMonth()]} a las ${hora}`;
}

/**
 * "✓ 2 citas nuevas, 1 quitada." o "Todo estaba al día."
 * @param {{ nuevas: number, cambiadas: number, quitadas: number }} cambios
 */
export function textoCambios({ nuevas, cambiadas, quitadas }) {
  const partes = [];
  if (nuevas) partes.push(nuevas === 1 ? '1 cita nueva' : `${nuevas} citas nuevas`);
  if (cambiadas) partes.push(cambiadas === 1 ? '1 cambiada' : `${cambiadas} cambiadas`);
  if (quitadas) partes.push(quitadas === 1 ? '1 quitada' : `${quitadas} quitadas`);
  return partes.length > 0 ? `✓ ${partes.join(', ')}.` : 'Todo estaba al día.';
}

/**
 * @param {{
 *   estado: { conectado: boolean, sincronizadoEn: string | null, error: string | null } | null,
 *   hogar: { franjas: { comida: [string, string], cena: [string, string] } }
 * }} opciones estado: null si no se ha podido pedir (sale un aviso y las horas igual).
 * @returns {HTMLElement}
 */
export function crearSeccionCalendario({ estado, hogar }) {
  // La parte de arriba cambia (conectar ⇄ conectado); las horas, no.
  const zona = el('div', { class: 'calendario__zona' });

  if (estado === null) zona.replaceChildren(crearAviso({ mensaje: 'No se ha podido saber si tu casa tiene calendario.' }));
  else if (estado.conectado) verConectado(estado);
  else verConectar();

  /** Sin calendario: el campo para pegar la dirección y "Conectar". */
  function verConectar() {
    const aviso = el('div');
    const campo = crearCampo({
      etiqueta: 'Dirección iCal privada',
      nombre: 'direccion-calendario',
      // type="url" saca el teclado con "/" y ".com"; sin autocompletar ni
      // corrector: es una clave larga, no una palabra.
      atributos: { type: 'url', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 1000 },
    });
    const conectar = el('button', { class: 'boton boton--primario', type: 'submit', 'data-escribe': true }, 'Conectar');

    /** @param {SubmitEvent} evento */
    async function alEnviar(evento) {
      evento.preventDefault();
      if (conectar.disabled) return;
      aviso.replaceChildren();
      const direccion = leerCampo(campo);
      // Solo miro que no esté vacío: si no es de Google, lo dice el servidor (y ni la pide).
      ponerErrorCampo(campo, direccion ? null : 'Pega la dirección iCal privada de tu calendario.');
      if (!direccion) {
        campo.querySelector('input').focus();
        return;
      }
      ponerCargando(conectar, true, 'Comprobando…');
      try {
        const respuesta = await api.put('/hogar/calendario', { direccion });
        const citas = respuesta.citas === 1 ? '1 cita' : `${respuesta.citas} citas`;
        verConectado(respuesta.calendario, `✓ Calendario conectado: ${citas} a la hora de comer o cenar en las próximas ${SEMANAS_CALENDARIO} semanas.`);
      } catch (error) {
        ponerCargando(conectar, false);
        if (error.campos?.direccion) {
          ponerErrorCampo(campo, error.campos.direccion);
          campo.querySelector('input').focus();
        } else {
          aviso.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, 'No se ha podido conectar el calendario.') }));
        }
      }
    }

    zona.replaceChildren(
      el(
        'form',
        { class: 'formulario', novalidate: true, onsubmit: alEnviar },
        aviso,
        campo,
        el(
          'details',
          { class: 'calendario__ayuda' },
          el('summary', {}, 'Dónde la encuentro'),
          el(
            'ol',
            {},
            el('li', {}, 'Abre Google Calendar en el ordenador (en la app del móvil no sale).'),
            el('li', {}, 'Ve a Configuración y, a la izquierda, elige tu calendario.'),
            el('li', {}, 'Baja hasta "Dirección secreta en formato iCal" y cópiala.')
          ),
          el('p', { class: 'tono--aviso' }, 'Es privada, como una contraseña: quien la tenga ve todo tu calendario. Aquí se guarda cifrada.')
        ),
        el('div', { class: 'seccion__acciones' }, conectar)
      )
    );
  }

  /**
   * Con calendario: conectado, cuándo se sincronizó, si falló, y los botones.
   * @param {{ sincronizadoEn: string | null, error: string | null }} datos
   * @param {string} [exito] El aviso verde de lo que acaba de pasar.
   */
  function verConectado(datos, exito) {
    const aviso = el('div', { 'aria-live': 'polite' }, exito && crearAviso({ tipo: 'exito', mensaje: exito }));
    const cuando = el('p', { class: 'tono--tenue' }, datos.sincronizadoEn ? `Sincronizado ${textoHace(datos.sincronizadoEn)}.` : 'Aún no se ha sincronizado.');
    const motivo = datos.error && el('p', { class: 'tono--aviso' }, MOTIVOS[datos.error] ?? MOTIVOS.SIN_RESPUESTA);
    const sincronizar = el('button', { class: 'boton boton--secundario', type: 'button', 'data-escribe': true }, 'Sincronizar ahora');
    const quitar = el('button', { class: 'boton boton--fantasma calendario__quitar', type: 'button', 'data-escribe': true }, 'Quitar el calendario');

    sincronizar.addEventListener('click', async () => {
      ponerCargando(sincronizar, true, 'Sincronizando…');
      try {
        const respuesta = await api.post('/hogar/calendario/sincronizar', { forzar: true });
        // Si Google falló, sincronizado es false y el motivo viene en el estado.
        verConectado(respuesta.calendario, respuesta.sincronizado ? textoCambios(respuesta.cambios) : undefined);
        zona.querySelector('button')?.focus();
      } catch (error) {
        ponerCargando(sincronizar, false);
        aviso.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, 'No se ha podido sincronizar.') }));
      }
    });

    quitar.addEventListener('click', async () => {
      const seguro = await confirmar({
        titulo: 'Quitar el calendario',
        texto: 'Se dejará de leer tu calendario y se quitarán de la semana las citas que vinieron de él (de hoy en adelante), salvo las que hayas cambiado.',
        textoConfirmar: 'Quitar',
        peligroso: true,
      });
      if (!seguro) return;
      ponerCargando(quitar, true, 'Quitando…');
      try {
        await api.borrar('/hogar/calendario');
        verConectar();
        zona.querySelector('input')?.focus();
      } catch (error) {
        ponerCargando(quitar, false);
        aviso.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, 'No se ha podido quitar el calendario.') }));
      }
    });

    // replaceChildren() es del navegador: un null lo pintaría como texto "null".
    zona.replaceChildren(
      aviso,
      el('p', { class: 'tono--exito texto--fuerte' }, 'Calendario conectado.'),
      cuando,
      ...(motivo ? [motivo] : []),
      el('div', { class: 'seccion__acciones' }, sincronizar, quitar)
    );
  }

  return el(
    'section',
    { class: 'seccion', 'aria-labelledby': 'titulo-calendario' },
    el('h2', { class: 'titulo-seccion', id: 'titulo-calendario' }, 'Calendario'),
    el('p', { class: 'tono--tenue' }, 'Las citas a la hora de comer o cenar salen solas en la semana como "Fuera de casa".'),
    zona,
    crearHorasComer(hogar)
  );
}

/**
 * Las horas de comer de la casa (D-67): la franja de la comida y la de la
 * cena. Valen aunque no haya calendario. Las cuatro van juntas.
 * @param {{ franjas: { comida: [string, string], cena: [string, string] } }} hogar
 */
function crearHorasComer(hogar) {
  const aviso = el('div', { 'aria-live': 'polite' });
  /** @param {string} etiqueta @param {string} nombre @param {string} valor */
  const hora = (etiqueta, nombre, valor) => crearCampo({ etiqueta, nombre, valor, atributos: { type: 'time', required: true } });
  const campos = {
    comidaDesde: hora('Comida desde', 'comida-desde', hogar.franjas.comida[0]),
    comidaHasta: hora('Comida hasta', 'comida-hasta', hogar.franjas.comida[1]),
    cenaDesde: hora('Cena desde', 'cena-desde', hogar.franjas.cena[0]),
    cenaHasta: hora('Cena hasta', 'cena-hasta', hogar.franjas.cena[1]),
  };
  const guardar = el('button', { class: 'boton boton--secundario boton--ajustado', type: 'submit', 'data-escribe': true }, 'Guardar horas');

  /** @param {SubmitEvent} evento */
  async function alEnviar(evento) {
    evento.preventDefault();
    if (guardar.disabled) return;
    aviso.replaceChildren();
    const datos = Object.fromEntries(Object.entries(campos).map(([clave, campo]) => [clave, leerCampo(campo)]));
    const resultado = validarFranjas(datos);
    for (const [clave, campo] of Object.entries(campos)) ponerErrorCampo(campo, resultado.ok ? null : resultado.errores[clave] ?? null);
    if (!resultado.ok) return;
    ponerCargando(guardar, true);
    try {
      const { hogar: nuevo } = await api.patch('/hogar', resultado.datos);
      hogar.franjas = nuevo.franjas;
      const { comida, cena } = nuevo.franjas;
      aviso.replaceChildren(crearAviso({ tipo: 'exito', mensaje: `✓ Horas guardadas: comida de ${comida[0]} a ${comida[1]} y cena de ${cena[0]} a ${cena[1]}.` }));
    } catch (error) {
      if (error.campos) for (const [clave, campo] of Object.entries(campos)) ponerErrorCampo(campo, error.campos[clave] ?? null);
      else aviso.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, 'No se han podido guardar las horas.') }));
    } finally {
      ponerCargando(guardar, false);
    }
  }

  return el(
    'form',
    { class: 'formulario calendario__horas', novalidate: true, onsubmit: alEnviar },
    el(
      'fieldset',
      { class: 'calendario__franjas' },
      el('legend', { class: 'titulo-seccion' }, 'Horas de comer'),
      el('p', { class: 'tono--tenue' }, 'Una cita que pisa estas horas llena la comida o la cena.'),
      el('div', { class: 'formulario__pareja' }, campos.comidaDesde, campos.comidaHasta),
      el('div', { class: 'formulario__pareja' }, campos.cenaDesde, campos.cenaHasta)
    ),
    aviso,
    el('div', { class: 'seccion__acciones' }, guardar)
  );
}
