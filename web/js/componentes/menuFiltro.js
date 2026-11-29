/**
 * @file MenuFiltro (P-04, D-61): un icono que abre, justo debajo, un menú
 * con casillas. Se pueden marcar varias; ninguna quiere decir "sin filtro".
 * Cada cambio se aplica al momento, sin botón de "Aplicar".
 *
 * Es el patrón "disclosure" (un botón con aria-expanded que enseña y esconde
 * un bloque), no un menú de ARIA: dentro hay casillas normales, que el lector
 * ya sabe leer y que se manejan con Tab y Espacio. Se cierra con Escape, al
 * tocar fuera, al sacar el foco o con el mismo icono.
 *
 * Desde la fase 18 (D-65) el menú tiene GRUPOS: en el Inventario,
 * "Ubicación" y "Categoría", cada uno en su <fieldset> con su leyenda. Un
 * grupo se puede esconder (la ubicación no vale en "Usar pronto").
 *
 * Un grupo `unica` (el orden de Recetas, D-63) lleva radios en vez de
 * casillas: se elige uno, con las flechas del teclado, y el icono se rellena
 * cuando el elegido no es el de por defecto.
 */
import { el } from '../dom.js';
import { crearIcono } from './iconos.js';

/** Para que cada menú tenga su id (aria-controls) y sus radios su name. */
let contador = 0;

/**
 * @typedef {Object} GrupoFiltro
 * @property {string} clave Con la que me avisan los cambios ("ubicacion", "categoria"…).
 * @property {string} leyenda Lo que sale encima de sus casillas ("Ubicación").
 * @property {{ valor: string, etiqueta: string }[]} opciones
 * @property {string[]} elegidas
 * @property {boolean} [unica] Radios en vez de casillas.
 * @property {string} [porDefecto] Con `unica`: la opción con la que el icono NO se rellena.
 * @property {boolean} [dosColumnas] Las casillas en dos columnas (las 10 categorías).
 */

/**
 * @param {{
 *   leyenda: string,
 *   grupos: GrupoFiltro[],
 *   alCambiar: (clave: string, elegidas: string[]) => void,
 *   icono?: 'filtrar' | 'ordenar'
 * }} opciones leyenda: lo que lee el lector en el icono ("Filtrar").
 * @returns {{
 *   elemento: HTMLElement,
 *   ponerElegidas: (clave: string, elegidas: string[]) => void,
 *   mostrarGrupo: (clave: string, visible: boolean) => void
 * }}
 */
export function crearMenuFiltro({ leyenda, grupos, alCambiar, icono = 'filtrar' }) {
  const id = `menu-filtro-${++contador}`;

  // Cada grupo: su fieldset y sus casillas (o radios).
  const pintados = grupos.map((grupo) => {
    const casillas = grupo.opciones.map(({ valor }) =>
      el('input', {
        class: 'casilla__entrada',
        type: grupo.unica ? 'radio' : 'checkbox',
        // Los radios con el mismo name son un grupo: se elige uno.
        name: grupo.unica ? `${id}-${grupo.clave}` : undefined,
        value: valor,
        checked: grupo.elegidas.includes(valor),
        onchange: () => {
          actualizarBoton();
          alCambiar(grupo.clave, leerElegidas(casillas));
        },
      })
    );
    const caja = el(
      'fieldset',
      { class: grupo.dosColumnas ? 'menu-filtro__grupo menu-filtro__grupo--dos' : 'menu-filtro__grupo' },
      el('legend', { class: 'menu-filtro__leyenda' }, grupo.leyenda),
      el('div', { class: 'menu-filtro__opciones' }, grupo.opciones.map(({ etiqueta }, i) => el('label', { class: 'casilla' }, casillas[i], etiqueta)))
    );
    return { grupo, casillas, caja };
  });

  const menu = el('div', { class: 'menu-filtro__menu', id, hidden: true }, pintados.map(({ caja }) => caja));
  const boton = el(
    'button',
    {
      class: 'boton-icono menu-filtro__boton',
      type: 'button',
      title: leyenda,
      'aria-expanded': 'false',
      'aria-controls': id,
      onclick: () => (menu.hidden ? abrir() : cerrar()),
    },
    crearIcono(icono)
  );
  const elemento = el('div', { class: 'menu-filtro', onkeydown: alPulsarTecla, onfocusout: alPerderFoco }, boton, menu);
  actualizarBoton();

  /**
   * Las que están marcadas, en el orden de las opciones.
   * @param {HTMLInputElement[]} casillas
   */
  function leerElegidas(casillas) {
    return casillas.filter((casilla) => casilla.checked).map((casilla) => casilla.value);
  }

  /**
   * Los grupos que se ven ahora. Una función declarada (y no una const con
   * flecha): actualizarBoton() la usa antes de llegar a esta línea, y las
   * declaraciones de función se pueden usar desde el principio.
   */
  function visibles() {
    return pintados.filter(({ caja }) => !caja.hidden);
  }

  /**
   * El icono se rellena si hay algo filtrado, y el lector oye cuántas:
   * "Filtrar, 2 elegidas". Con un grupo `unica`, se rellena si no es la de
   * por defecto, y el lector oye cuál: "Ordenar, Más rápidas".
   */
  function actualizarBoton() {
    const unico = pintados.find(({ grupo }) => grupo.unica);
    if (unico) {
      const elegida = unico.grupo.opciones.find(({ valor }) => valor === leerElegidas(unico.casillas)[0]);
      boton.classList.toggle('menu-filtro__boton--activo', Boolean(elegida) && elegida.valor !== unico.grupo.porDefecto);
      boton.setAttribute('aria-label', elegida ? `${leyenda}, ${elegida.etiqueta}` : leyenda);
      return;
    }
    const cuantas = visibles().reduce((suma, { casillas }) => suma + leerElegidas(casillas).length, 0);
    boton.classList.toggle('menu-filtro__boton--activo', cuantas > 0);
    let nombre = leyenda;
    if (cuantas === 1) nombre = `${leyenda}, 1 elegida`;
    else if (cuantas > 1) nombre = `${leyenda}, ${cuantas} elegidas`;
    boton.setAttribute('aria-label', nombre);
  }

  function abrir() {
    menu.hidden = false;
    boton.setAttribute('aria-expanded', 'true');
    // El foco, a la primera casilla que se ve (con radios, a la elegida: así
    // las flechas siguen desde ella).
    const primeras = visibles()[0];
    if (primeras) (primeras.casillas.find((casilla) => primeras.grupo.unica && casilla.checked) ?? primeras.casillas[0]).focus();
    // Un toque fuera lo cierra. Lo escucho solo mientras está abierto.
    document.addEventListener('pointerdown', alTocarFuera);
  }

  /** @param {{ devolverFoco?: boolean }} [opciones] */
  function cerrar({ devolverFoco = false } = {}) {
    if (menu.hidden) return;
    menu.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', alTocarFuera);
    if (devolverFoco) boton.focus();
  }

  /** @param {PointerEvent} evento */
  function alTocarFuera(evento) {
    if (!elemento.contains(evento.target)) cerrar();
  }

  /** @param {KeyboardEvent} evento Escape cierra y devuelve el foco al icono. */
  function alPulsarTecla(evento) {
    if (evento.key === 'Escape' && !menu.hidden) {
      evento.stopPropagation();
      cerrar({ devolverFoco: true });
    }
  }

  /**
   * Si el foco se va a otra parte de la página (con Tab), cierro. Pero si se
   * va a algo que me contiene (la pantalla, con tabindex="-1"), no: es que he
   * tocado el texto de una casilla, que no recibe el foco, y el navegador se
   * lo da al contenedor más cercano. Si cerrase, la casilla no se marcaría.
   * Un toque fuera de verdad ya lo cierra alTocarFuera.
   * @param {FocusEvent} evento
   */
  function alPerderFoco(evento) {
    const destino = evento.relatedTarget;
    if (destino && !elemento.contains(destino) && !destino.contains(elemento)) cerrar();
  }

  /**
   * Marco las que me digan desde fuera (al quitar un filtro con su "✗").
   * @param {string} clave
   * @param {string[]} nuevas
   */
  function ponerElegidas(clave, nuevas) {
    const pintado = pintados.find(({ grupo }) => grupo.clave === clave);
    if (!pintado) return;
    for (const casilla of pintado.casillas) casilla.checked = nuevas.includes(casilla.value);
    actualizarBoton();
  }

  /**
   * Enseño o escondo un grupo entero ("Ubicación" no vale en "Usar pronto").
   * @param {string} clave
   * @param {boolean} visible
   */
  function mostrarGrupo(clave, visible) {
    const pintado = pintados.find(({ grupo }) => grupo.clave === clave);
    if (!pintado) return;
    pintado.caja.hidden = !visible;
    actualizarBoton();
  }

  return { elemento, ponerElegidas, mostrarGrupo };
}
