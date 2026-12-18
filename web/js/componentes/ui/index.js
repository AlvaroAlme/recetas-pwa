/**
 * @file Primitivas de la interfaz (DISENO_UI §3.2): piezas que no saben nada
 * de comida. Cada una es una función que recibe opciones y devuelve un
 * elemento, como los componentes de components/ui en Expo.
 * De momento, las que usa el Inventario.
 */
import { el } from '../../dom.js';

let contadorIds = 0;

/**
 * Un id único en la página, para unir cada <label for> con su <input>.
 * @param {string} prefijo
 * @returns {string}
 */
function nuevoId(prefijo) {
  contadorIds += 1;
  return `${prefijo}-${contadorIds}`;
}

/** El "espacio de nombres" de SVG: sin él, el navegador no dibuja el icono. */
const SVG = 'http://www.w3.org/2000/svg';

/**
 * Crea un elemento SVG con sus atributos. Es como el(), pero con
 * createElementNS: los elementos SVG no son HTML.
 * @param {string} etiqueta 'svg', 'circle', 'path'…
 * @param {Record<string, string>} atributos
 * @param {...SVGElement} hijos
 * @returns {SVGElement}
 */
export function elSvg(etiqueta, atributos, ...hijos) {
  const elemento = document.createElementNS(SVG, etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) elemento.setAttribute(nombre, valor);
  elemento.append(...hijos);
  return elemento;
}

/**
 * Icono de información: un círculo con una "i" (SVG propio, D-30). Toma el
 * color del texto (currentColor) y el lector de pantallas lo salta
 * (aria-hidden): la información ya la da el texto de al lado.
 * @returns {SVGElement}
 */
function crearIconoInfo() {
  return elSvg(
    'svg',
    {
      class: 'campo__icono',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    elSvg('circle', { cx: '12', cy: '12', r: '9' }),
    elSvg('path', { d: 'M12 11v5M12 7.5v.5' })
  );
}

/** Los trazos de las marcas que van delante de un texto (24 × 24). */
const TRAZOS_MARCA = {
  bien: 'M5 12.5l4.5 4.5L19 7',
  mal: 'M6 6l12 12M18 6L6 18',
  mas: 'M12 5v14M5 12h14',
};
/** El carácter que escribo en el texto y la marca que dibujo en su lugar. */
const CARACTERES_MARCA = { '✓': 'bien', '✗': 'mal', '+': 'mas' };

/**
 * Una marca (✓, ✗ o +) dibujada en SVG, del tamaño y el color del texto
 * que la rodea. Antes eran caracteres, y cada tipo de letra los pinta
 * distinto (los detalles del rediseño, 2026-11-23). El lector la salta: el
 * texto ya dice lo que pasa ("Guardada", "Te falta"…).
 * @param {keyof typeof TRAZOS_MARCA} nombre
 * @returns {SVGElement}
 */
export function crearMarca(nombre) {
  return elSvg(
    'svg',
    {
      class: 'simbolo',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2.5',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    elSvg('path', { d: TRAZOS_MARCA[nombre] })
  );
}

/**
 * Si el texto empieza por "✓ ", "✗ " o "+ ", cambio ese carácter por su
 * marca en SVG. Así sigo escribiendo los textos como siempre:
 *   el('p', {}, conMarca('✓ Guardada en Recetas'))
 * @param {string} texto
 * @returns {Array<string | SVGElement>} Para meterlo en el() (lo aplana).
 */
export function conMarca(texto) {
  const nombre = CARACTERES_MARCA[texto[0]];
  if (!nombre || texto[1] !== ' ') return [texto];
  return [crearMarca(nombre), texto.slice(1)];
}

/**
 * Chips de opción única. Por dentro son radios nativos: el navegador me da
 * gratis las flechas del teclado y el "1 de 3, seleccionado" del lector.
 * @param {{
 *   leyenda: string,
 *   nombre: string,
 *   opciones: { valor: string, etiqueta: string }[],
 *   seleccionado?: string | null,
 *   alCambiar: (valor: string) => void,
 *   leyendaVisible?: boolean
 * }} opciones
 * @returns {HTMLFieldSetElement}
 */
/**
 * Chips de opción única. Por dentro son radios nativos: el navegador me da
 * gratis las flechas del teclado y el "1 de 3, seleccionado" del lector.
 * @param {{
 *   leyenda: string,
 *   nombre: string,
 *   opciones: { valor: string, etiqueta: string | Node }[],
 *   seleccionado?: string | null,
 *   alCambiar?: (valor: string) => void,
 *   leyendaVisible?: boolean
 * }} opciones La etiqueta puede ser un nodo, si una parte cambia después
 *   ("Usar pronto · 3", D-61).
 * @returns {HTMLFieldSetElement}
 */
export function crearSelector({ leyenda, nombre, opciones, seleccionado = null, alCambiar, leyendaVisible = true }) {
  const idError = nuevoId(`${nombre}-error`);
  const chips = opciones.flatMap(({ valor, etiqueta }) => {
    const id = nuevoId(nombre);
    return [
      el('input', {
        class: 'solo-lector',
        type: 'radio',
        name: nombre,
        id,
        value: valor,
        checked: valor === seleccionado,
        onchange: () => alCambiar?.(valor),
      }),
      // ", recomendado" solo lo oye el lector, y solo cuando se recomienda.
      el('label', { class: 'chip', for: id }, etiqueta, el('span', { class: 'solo-lector', hidden: true }, ', recomendado')),
    ];
  });
  return el(
    'fieldset',
    { class: 'selector', 'aria-describedby': idError },
    el('legend', { class: leyendaVisible ? 'selector__leyenda' : 'solo-lector' }, leyenda),
    el('div', { class: 'selector__opciones' }, chips),
    el('p', { class: 'campo__error', id: idError, hidden: true })
  );
}

/**
 * Marca una opción del selector (o ninguna, con null).
 * @param {HTMLFieldSetElement} selector
 * @param {string | null} valor
 */
export function elegirEnSelector(selector, valor) {
  for (const radio of selector.querySelectorAll('input[type="radio"]')) {
    radio.checked = radio.value === valor;
  }
}

/**
 * La opción marcada, o null si no hay ninguna.
 * @param {HTMLFieldSetElement} selector
 * @returns {string | null}
 */
export function leerSelector(selector) {
  return selector.querySelector('input:checked')?.value ?? null;
}

/**
 * Resalta las opciones recomendadas (borde grueso y "recomendado" para el lector).
 * @param {HTMLFieldSetElement} selector
 * @param {readonly string[]} valores
 */
export function recomendarEnSelector(selector, valores) {
  for (const radio of selector.querySelectorAll('input[type="radio"]')) {
    const chip = radio.nextElementSibling;
    const recomendada = valores.includes(radio.value);
    chip.classList.toggle('chip--recomendado', recomendada);
    chip.querySelector('.solo-lector').hidden = !recomendada;
  }
}

/**
 * Fila de una lista que lleva a otra pantalla. Es UN enlace, así que el
 * lector la lee entera: "Leche, Caduca mañana, 1 l".
 * El subtítulo sale como etiqueta de estado (con su tono e icono); con
 * tono: null es un texto normal en gris (los resúmenes de Perfil).
 * `lugar` ("Nevera") sale en gris bajo el título, cuando la lista mezcla
 * ubicaciones (Inventario en Todo, D-61).
 * `dibujo` (D-65): el círculo de su categoría, a la izquierda (decorativo).
 * @param {{ href: string, titulo: string | Node | (string | Node)[], lugar?: string, subtitulo?: string, tono?: string | null, detalle?: string, dibujo?: Node }} opciones
 * @returns {HTMLLIElement}
 */
export function crearFila({ href, titulo, lugar, subtitulo, tono = 'tenue', detalle, dibujo }) {
  return el(
    'li',
    {},
    el(
      'a',
      { class: 'fila', href },
      dibujo,
      el(
        'span',
        { class: 'fila__textos' },
        el('span', { class: 'fila__titulo' }, titulo),
        lugar && el('span', { class: 'fila__subtitulo fila__subtitulo--texto' }, lugar),
        subtitulo && el('span', { class: tono ? `fila__subtitulo tono--${tono}` : 'fila__subtitulo fila__subtitulo--texto' }, subtitulo)
      ),
      detalle && el('span', { class: 'fila__detalle' }, detalle)
    )
  );
}

/**
 * Estado "cargando": un círculo que gira y el mensaje. role="status" hace
 * que el lector lo anuncie sin interrumpir.
 * @param {string} mensaje
 * @returns {HTMLDivElement}
 */
export function crearCarga(mensaje) {
  return el(
    'div',
    { class: 'carga', role: 'status' },
    el('span', { class: 'carga__indicador', 'aria-hidden': 'true' }),
    el('p', {}, mensaje)
  );
}

/**
 * Estado vacío: dice POR QUÉ está vacío y QUÉ hacer. Encima, el gorro de la
 * landing saluda dentro de su sol (D-75). Es decoración: alt vacío, así el
 * lector se lo salta. Lleva su ancho y su alto para que la página no salte
 * mientras llega la imagen.
 * @param {{ titulo: string, descripcion: string, accion?: Node }} opciones
 * @returns {HTMLElement}
 */
export function crearVacio({ titulo, descripcion, accion }) {
  return el(
    'section',
    { class: 'vacio' },
    el(
      'div',
      { class: 'vacio__sol' },
      el('img', { class: 'vacio__gorro', src: '/img/personajes/gorro-saluda.webp', alt: '', width: 330, height: 536, decoding: 'async' })
    ),
    el('h2', { class: 'vacio__titulo' }, titulo),
    el('p', { class: 'tono--tenue' }, descripcion),
    accion
  );
}

/**
 * Sin red y sin copia guardada de esta pantalla (DISENO_UI §8). Al volver la
 * red, conexion.js repinta la pantalla él solo; "Reintentar" es por si acaso.
 * @param {() => void} alReintentar
 * @returns {HTMLElement}
 */
export function crearSinConexion(alReintentar) {
  return crearVacio({
    titulo: 'Sin conexión',
    descripcion: 'Conéctate a internet para ver esta pantalla por primera vez.',
    accion: el('button', { class: 'boton boton--secundario boton--ajustado', type: 'button', onclick: alReintentar }, 'Reintentar'),
  });
}

/**
 * Mensaje destacado. Los errores usan role="alert" (el lector los dice al
 * momento); el resto, role="status".
 * @param {{ tipo?: 'error' | 'aviso' | 'exito', mensaje: string, accion?: Node }} opciones
 * @returns {HTMLDivElement}
 */
export function crearAviso({ tipo = 'error', mensaje, accion }) {
  return el(
    'div',
    { class: `aviso aviso--${tipo}`, role: tipo === 'error' ? 'alert' : 'status' },
    el('p', {}, ...partirMarca(tipo, mensaje)),
    accion
  );
}

/**
 * En un aviso de éxito, el "✓ " del principio va en su propio <span> para
 * que haga un "pop" al aparecer (D-56). El lector lo sigue leyendo igual:
 * el texto no cambia, solo cómo está repartido.
 * @param {string} tipo
 * @param {string | Node} mensaje
 * @returns {Array<string | Node>}
 */
function partirMarca(tipo, mensaje) {
  if (tipo !== 'exito' || typeof mensaje !== 'string' || !mensaje.startsWith('✓ ')) return [mensaje];
  return [el('span', { class: 'aviso__marca' }, crearMarca('bien')), mensaje.slice(1)];
}

/**
 * Campo de texto con su etiqueta, su ayuda y su hueco para el error (§3.2 CampoTexto).
 * Si es una contraseña, le pongo dentro un botón "Mostrar / Ocultar" para que
 * puedas ver lo que escribes. También sirve para un <textarea> (texto largo)
 * o un <select> (elegir de una lista corta), con la misma etiqueta y error.
 * @param {{
 *   etiqueta: string | Array<string | Node>,
 *   nombre: string,
 *   valor?: string,
 *   ayuda?: string,
 *   atributos?: Record<string, any>,
 *   elemento?: 'input' | 'textarea' | 'select',
 *   opciones?: { valor: string, etiqueta: string }[]
 * }} opciones atributos: los del control (type, placeholder, inputmode, oninput…).
 *   opciones: solo para el <select>.
 * @returns {HTMLDivElement}
 */
export function crearCampo({ etiqueta, nombre, valor, ayuda, atributos = {}, elemento = 'input', opciones = [] }) {
  const id = nuevoId(nombre);
  const idAyuda = `${id}-ayuda`;
  // Lo que comparten los tres: la clase, el id, el name y la ayuda.
  const comunes = {
    class: 'campo__entrada',
    id,
    name: nombre,
    'aria-describedby': ayuda ? idAyuda : null,
  };
  // El control en una constante: el botón de la contraseña necesita cambiarle el type.
  let entrada;
  if (elemento === 'select') {
    entrada = el(
      'select',
      { ...comunes, ...atributos },
      opciones.map((opcion) => el('option', { value: opcion.valor, selected: opcion.valor === valor }, opcion.etiqueta))
    );
  } else if (elemento === 'textarea') {
    entrada = el('textarea', { ...comunes, placeholder: ' ', ...atributos }, valor ?? '');
  } else {
    entrada = el('input', { ...comunes, type: 'text', value: valor, placeholder: ' ', ...atributos });
  }
  // Solo en las contraseñas. type: 'button' para que no envíe el formulario.
  // El aria-label lleva el texto que se ve ("Mostrar") y dice de qué es.
  const botonVer =
    atributos.type === 'password' &&
    el(
      'button',
      {
        class: 'campo__ver',
        type: 'button',
        'aria-controls': id,
        'aria-label': 'Mostrar contraseña',
        onclick: () => {
          const mostrar = entrada.type === 'password';
          entrada.type = mostrar ? 'text' : 'password';
          botonVer.textContent = mostrar ? 'Ocultar' : 'Mostrar';
          botonVer.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
        },
      },
      'Mostrar'
    );
  return el(
    'div',
    { class: 'campo' },
    el(
      'div',
      { class: 'campo__caja' },
      el('label', { class: 'campo__etiqueta', for: id }, etiqueta),
      entrada,
      botonVer
    ),
    ayuda && el('p', { class: 'campo__ayuda', id: idAyuda }, crearIconoInfo(), ayuda),
    el('p', { class: 'campo__error', id: `${id}-error`, hidden: true })
  );
}

/**
 * Pone (o quita, sin mensaje) el error de un campo o de un selector. El
 * error no depende solo del color: lleva la marca "✗" y texto, y el lector lo lee
 * porque el campo apunta a él con aria-describedby.
 * @param {HTMLElement} campo Lo que devuelve crearCampo() o crearSelector().
 * @param {string | null | undefined} mensaje
 */
export function ponerErrorCampo(campo, mensaje) {
  const error = campo.querySelector('.campo__error');
  error.replaceChildren(...(mensaje ? conMarca(`✗ ${mensaje}`) : []));
  error.hidden = !mensaje;

  // La casilla de las condiciones (D-84) también es un campo, con su error.
  const entrada = campo.querySelector('.campo__entrada, .casilla__entrada');
  if (!entrada) return; // los selectores ya apuntan siempre a su error
  const ayuda = campo.querySelector('.campo__ayuda');
  if (ayuda) ayuda.hidden = Boolean(mensaje);
  if (mensaje) {
    entrada.setAttribute('aria-invalid', 'true');
    entrada.setAttribute('aria-describedby', error.id);
  } else {
    entrada.removeAttribute('aria-invalid');
    if (ayuda) {
      entrada.setAttribute('aria-describedby', ayuda.id);
    } else {
      entrada.removeAttribute('aria-describedby');
    }
  }
}

/**
 * Botón en estado "Guardando…": no se puede volver a pulsar (evita guardar
 * dos veces) y el lector sabe que está ocupado.
 * @param {HTMLButtonElement} boton
 * @param {boolean} cargando
 * @param {string} [textoCargando]
 */
export function ponerCargando(boton, cargando, textoCargando = 'Guardando…') {
  if (cargando) {
    boton.dataset.texto = boton.textContent;
    boton.textContent = textoCargando;
  } else if (boton.dataset.texto) {
    boton.textContent = boton.dataset.texto;
  }
  boton.disabled = cargando;
  boton.setAttribute('aria-busy', String(cargando));
}

/**
 * Una sugerencia del autocompletado.
 * @typedef {Object} Sugerencia
 * @property {string} texto Lo que se escribe en el campo al elegirla.
 * @property {string} [detalle] Texto pequeño a la derecha ("l · Nevera").
 * @property {any} [datos] Lo que necesite quien la elige (no se enseña).
 */

/**
 * Convierte un campo de texto en un combobox con sugerencias debajo
 * (D-42, DISENO_UI §3.2 Autocompletar). El foco se queda SIEMPRE en el
 * input: las flechas mueven la opción activa con aria-activedescendant.
 * @param {HTMLDivElement} campo El que devuelve crearCampo().
 * @param {{
 *   buscar: (texto: string) => Promise<Sugerencia[]>,
 *   alElegir: (sugerencia: Sugerencia) => void,
 *   espera?: number
 * }} opciones buscar no debe lanzar errores: si algo falla, que devuelva [].
 *   espera: milisegundos desde la última tecla antes de buscar.
 */
export function crearAutocompletar(campo, { buscar, alElegir, espera = 250 }) {
  const entrada = campo.querySelector('.campo__entrada');
  const idLista = `${entrada.id}-sugerencias`;
  const lista = el('ul', { class: 'sugerencias', id: idLista, role: 'listbox', 'aria-label': 'Sugerencias', hidden: true });
  campo.querySelector('.campo__caja').append(lista);

  entrada.setAttribute('role', 'combobox');
  entrada.setAttribute('aria-autocomplete', 'list');
  entrada.setAttribute('aria-expanded', 'false');
  entrada.setAttribute('aria-controls', idLista);

  /** @type {Sugerencia[]} */
  let opciones = [];
  let activa = -1; // la opción marcada con las flechas (-1 = ninguna)
  let temporizador;
  let turno = 0;

  function cerrar() {
    lista.hidden = true;
    entrada.setAttribute('aria-expanded', 'false');
    entrada.removeAttribute('aria-activedescendant');
    activa = -1;
  }

  /** @param {Sugerencia[]} sugerencias */
  function pintar(sugerencias) {
    opciones = sugerencias;
    activa = -1;
    lista.replaceChildren(
      ...sugerencias.map((sugerencia, indice) =>
        el(
          'li',
          {
            class: 'sugerencias__opcion',
            id: `${idLista}-${indice}`,
            role: 'option',
            'aria-selected': 'false',
            // Sin esto, al pulsar la opción el input perdería el foco (blur),
            // la lista se cerraría y el clic no llegaría a la opción.
            onmousedown: (evento) => evento.preventDefault(),
            onclick: () => elegir(indice),
          },
          el('span', {}, sugerencia.texto),
          sugerencia.detalle && el('span', { class: 'sugerencias__detalle' }, sugerencia.detalle)
        )
      )
    );
    if (sugerencias.length === 0) {
      cerrar();
      return;
    }
    lista.hidden = false;
    entrada.setAttribute('aria-expanded', 'true');
  }

  /** @param {number} indice */
  function marcar(indice) {
    activa = indice;
    for (const [i, opcion] of [...lista.children].entries()) {
      opcion.setAttribute('aria-selected', String(i === indice));
    }
    const opcion = lista.children[indice];
    entrada.setAttribute('aria-activedescendant', opcion.id);
    opcion.scrollIntoView({ block: 'nearest' });
  }

  /** @param {number} indice */
  function elegir(indice) {
    const sugerencia = opciones[indice];
    cerrar();
    entrada.value = sugerencia.texto;
    alElegir(sugerencia);
  }

  // Busco cuando el usuario deja de escribir 250 ms, no con cada tecla.
  entrada.addEventListener('input', () => {
    clearTimeout(temporizador);
    const texto = entrada.value;
    temporizador = setTimeout(async () => {
      const miTurno = ++turno;
      const sugerencias = await buscar(texto);
      // Si mientras buscaba ha escrito más, o se ha ido del campo, no pinto.
      if (miTurno === turno && document.activeElement === entrada) pintar(sugerencias);
    }, espera);
  });

  entrada.addEventListener('keydown', (evento) => {
    if (lista.hidden) return;
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      marcar((activa + 1) % opciones.length);
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      marcar(activa <= 0 ? opciones.length - 1 : activa - 1);
    } else if (evento.key === 'Enter' && activa >= 0) {
      evento.preventDefault(); // que Intro elija, no que envíe el formulario
      elegir(activa);
    } else if (evento.key === 'Escape') {
      evento.preventDefault();
      cerrar();
    }
  });

  entrada.addEventListener('blur', cerrar);
}

/**
 * Pregunta de confirmación en un <dialog> (D-28), como Alert.alert de Expo.
 * showModal() pone el foco dentro, bloquea el resto de la página y cierra
 * con Esc. El foco empieza en "Cancelar" (lo seguro) y, al cerrar, vuelve
 * al botón que lo abrió.
 * @param {{ titulo: string, texto: string, textoConfirmar: string, peligroso?: boolean }} opciones
 * @returns {Promise<boolean>} true si pulsa el botón de confirmar.
 */
export function confirmar({ titulo, texto, textoConfirmar, peligroso = false }) {
  const idTitulo = nuevoId('dialogo-titulo');
  const idTexto = nuevoId('dialogo-texto');
  const dialogo = el(
    'dialog',
    { class: 'dialogo', 'aria-labelledby': idTitulo, 'aria-describedby': idTexto },
    // method="dialog": al pulsar un botón, el formulario cierra el diálogo
    // y deja su value en dialogo.returnValue.
    el(
      'form',
      { method: 'dialog' },
      el('h2', { class: 'dialogo__titulo', id: idTitulo }, titulo),
      el('p', { id: idTexto }, texto),
      el(
        'div',
        { class: 'dialogo__acciones' },
        el('button', { class: 'boton boton--secundario', value: 'cancelar', autofocus: true }, 'Cancelar'),
        el('button', { class: `boton ${peligroso ? 'boton--peligro' : 'boton--primario'}`, value: 'confirmar' }, textoConfirmar)
      )
    )
  );

  const anterior = document.activeElement;
  document.body.append(dialogo);
  dialogo.showModal();

  return new Promise((resolver) => {
    dialogo.addEventListener(
      'close',
      () => {
        dialogo.remove();
        anterior?.focus();
        resolver(dialogo.returnValue === 'confirmar');
      },
      { once: true }
    );
  });
}

/**
 * Lo que hay escrito en un campo de crearCampo().
 * @param {HTMLElement} campo
 * @returns {string}
 */
export function leerCampo(campo) {
  return campo.querySelector('.campo__entrada').value;
}