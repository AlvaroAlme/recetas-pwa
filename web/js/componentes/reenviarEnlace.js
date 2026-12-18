/**
 * @file El botón "Reenviar el enlace" (D-85): pide otro correo para
 * confirmar el email. Lo usan Crear cuenta ("Mira tu correo") y Entrar
 * (cuando aún no lo has confirmado). El servidor contesta siempre lo mismo,
 * haya o no una cuenta pendiente con ese email.
 */
import { api, mensajeDeError } from '../api.js';
import { crearAviso, ponerCargando } from './ui/index.js';
import { el } from '../dom.js';

/**
 * @param {{ email: () => string, zona: HTMLElement, ajustado?: boolean }} opciones
 *   email: lo leo al pulsar (en Entrar puede haberlo cambiado); zona: donde
 *   digo si ha ido bien o mal; ajustado: el botón pequeño, dentro de un aviso.
 * @returns {HTMLButtonElement}
 */
export function crearBotonReenviar({ email, zona, ajustado = false }) {
  const boton = el(
    'button',
    { class: `boton boton--secundario${ajustado ? ' boton--ajustado' : ''}`, type: 'button', 'data-escribe': true, onclick: reenviar },
    'Reenviar el enlace'
  );

  async function reenviar() {
    ponerCargando(boton, true, 'Enviando…');
    try {
      await api.post('/auth/reenviar-confirmacion', { email: email() });
      zona.replaceChildren(crearAviso({ tipo: 'exito', mensaje: '✓ Te lo he vuelto a enviar.' }));
    } catch (error) {
      // 429 ("Has pedido demasiados enlaces…") y 502 traen su mensaje.
      const mensaje = error.estado === 429 || error.estado === 502 ? error.message : mensajeDeError(error, 'No se ha podido enviar el enlace.');
      zona.replaceChildren(crearAviso({ mensaje }));
    } finally {
      ponerCargando(boton, false);
    }
  }

  return boton;
}
