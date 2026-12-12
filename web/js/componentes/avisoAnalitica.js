/**
 * @file El aviso de las estadísticas (P-38, D-82): la ventana que pregunta
 * si dejo contar las visitas con Google Analytics. Es la misma ventana que
 * los avisos de la IA (avisoPrivacidad.js), con la cara del gorro junto al
 * título.
 *
 * Tres salidas:
 * - "Aceptar" o "Rechazar": se cierra con 'aceptada' o 'rechazada'. Los dos
 *   botones son iguales (la AEPD pide que rechazar sea tan fácil como aceptar).
 * - "Más información" (o Escape): se cierra con null, sin decidir. El enlace
 *   lleva a /privacidad (lo abre el router). Vuelve a salir la próxima vez.
 *
 * No guardo nada: eso lo hace quien me llama (guardarDecisionAnalitica).
 */
import { el } from '../dom.js';

/**
 * Mientras la ventana está abierta, aquí está la promesa que se cumple al
 * cerrarla. Así el aviso de la IA espera a que acabe y no sale encima (P-38).
 * @type {Promise<unknown>}
 */
let cerrada = Promise.resolve();

/** @returns {Promise<unknown>} Se cumple cuando no hay aviso de estadísticas abierto. */
export function avisoAnaliticaCerrado() {
  return cerrada;
}

/**
 * @returns {Promise<'aceptada' | 'rechazada' | null>} null si se cierra sin decidir.
 */
export function pedirAvisoAnalitica() {
  const botonRechazar = el('button', { class: 'boton boton--secundario', type: 'button' }, 'Rechazar');
  const botonAceptar = el('button', { class: 'boton boton--secundario', type: 'button' }, 'Aceptar');
  const enlace = el('a', { href: '/privacidad' }, 'Más información');
  const dialogo = el(
    'dialog',
    { class: 'dialogo aviso-privacidad', 'aria-labelledby': 'aviso-analitica-titulo' },
    el(
      'div',
      { class: 'aviso-analitica__cabeza' },
      // Decorativa: el título ya lo dice todo.
      el('img', { src: '/img/personajes/gorro-cara.webp', alt: '', width: 52, height: 52, decoding: 'async' }),
      el('h2', { class: 'dialogo__titulo', id: 'aviso-analitica-titulo' }, '¿Me dejas contar las visitas?')
    ),
    el('p', {}, 'Uso Google Analytics para saber cuánta gente usa Stockpot y qué pantallas se usan más. No ve lo que guardas, ni tus productos ni tus recetas.'),
    el('p', {}, 'Puedes cambiarlo cuando quieras en Perfil › Privacidad. ', enlace),
    el('div', { class: 'dialogo__acciones' }, botonRechazar, botonAceptar)
  );

  /** @type {'aceptada' | 'rechazada' | null} */
  let decision = null;
  const anterior = document.activeElement;
  document.body.append(dialogo);
  dialogo.showModal();
  // El foco en "Rechazar": un Intro sin querer no acepta nada.
  botonRechazar.focus();

  botonRechazar.addEventListener('click', () => {
    decision = 'rechazada';
    dialogo.close();
  });
  botonAceptar.addEventListener('click', () => {
    decision = 'aceptada';
    dialogo.close();
  });
  // El clic sigue hasta el router, que abre /privacidad: yo solo cierro.
  enlace.addEventListener('click', () => dialogo.close());

  const promesa = new Promise((resolver) => {
    dialogo.addEventListener(
      'close',
      () => {
        dialogo.remove();
        if (anterior?.isConnected) anterior.focus();
        resolver(decision);
      },
      { once: true }
    );
  });
  cerrada = promesa;
  return promesa;
}
