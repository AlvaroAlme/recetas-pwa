/**
 * @file Alimentación (P-37, D-79): mis preferencias, que son mías y no de la
 * casa. Con ellas, Productos de temporada y el Recetario típico marcan lo
 * que no encaja (o lo ocultan, si lo pido aquí) y el Ayudante las sabe en
 * cada mensaje.
 */
import { DIETAS, ETIQUETAS_DIETA } from '/compartido/dietas.js';
import { validarAlimentacion } from '/compartido/validacion.js';
import { api, mensajeDeError } from '../api.js';
import { crearAviso, ponerCargando } from '../componentes/ui/index.js';
import { el } from '../dom.js';
import { ponerUsuario } from '../yo.js';
import { pantallaDePerfil } from './comunPerfil.js';

/** Lo que explico debajo de cada una: qué deja fuera. */
const AYUDAS = Object.freeze({
  vegetariana: 'Sin carne ni pescado.',
  vegana: 'Sin nada de origen animal: tampoco huevo, lácteos ni miel.',
  sin_gluten: 'Para celíacos: sin trigo, cebada ni centeno.',
  sin_lactosa: 'Sin leche ni lo que se hace con ella.',
});

/**
 * @returns {import('../router.js').Vista}
 */
export function pantallaPerfilAlimentacion() {
  return pantallaDePerfil({
    titulo: 'Alimentación',
    atras: '/perfil',
    mensajeError: 'No se han podido cargar tus preferencias.',
    pintar({ usuario }) {
      return [crearFormulario(usuario)];
    },
  });
}

/**
 * Una casilla (o un botón de radio) con su nombre en negrita y la ayuda
 * debajo. Todo va dentro del <label>: se pulsa en cualquier parte y el
 * lector lo lee entero.
 * @param {{ tipo?: 'checkbox' | 'radio', nombre: string, valor?: string, titulo: string, ayuda: string, marcada: boolean }} opciones
 */
function crearCasilla({ tipo = 'checkbox', nombre, valor, titulo, ayuda, marcada }) {
  const entrada = el('input', { class: 'casilla__entrada', type: tipo, name: nombre, value: valor, checked: marcada });
  const textos = el(
    'span',
    { class: 'casilla__textos' },
    el('span', { class: 'texto--fuerte' }, titulo),
    el('span', { class: 'casilla__ayuda tono--tenue' }, ayuda)
  );
  return { entrada, casilla: el('label', { class: 'casilla casilla--con-ayuda' }, entrada, textos), textos };
}

/**
 * El formulario: las cuatro dietas en un fieldset y, aparte, en otro con
 * su título, qué hago con lo que no encaje. Son dos radios y no una casilla
 * más, para que no parezca otra dieta: es elegir entre marcarlo u ocultarlo.
 * @param {{ alimentacion?: { dietas: string[], ocultar: boolean } }} usuario
 */
function crearFormulario(usuario) {
  const actual = usuario.alimentacion ?? { dietas: [], ocultar: false };
  const aviso = el('div', { role: 'status' });

  const dietas = DIETAS.map((dieta) =>
    crearCasilla({ nombre: dieta, titulo: ETIQUETAS_DIETA[dieta], ayuda: AYUDAS[dieta], marcada: actual.dietas.includes(dieta) })
  );
  const [vegetariana, vegana] = dietas;
  // La ayuda de "vegetariana" cambia cuando la vegana ya la incluye.
  const ayudaVegetariana = vegetariana.textos.lastChild;

  /**
   * Vegana incluye vegetariana: si marco vegana, la vegetariana sale marcada
   * y sin poder tocarse, y la ayuda dice por qué. Al desmarcar vegana, la
   * vegetariana vuelve a como estaba antes.
   */
  let vegetarianaAntes = vegetariana.entrada.checked;
  function ajustarVegetariana() {
    if (vegana.entrada.checked) {
      if (!vegetariana.entrada.disabled) vegetarianaAntes = vegetariana.entrada.checked;
      vegetariana.entrada.checked = true;
      vegetariana.entrada.disabled = true;
      ayudaVegetariana.textContent = 'La vegana ya lo incluye.';
    } else {
      vegetariana.entrada.disabled = false;
      vegetariana.entrada.checked = vegetarianaAntes;
      ayudaVegetariana.textContent = AYUDAS.vegetariana;
    }
  }
  vegana.entrada.addEventListener('change', ajustarVegetariana);
  vegetariana.entrada.addEventListener('change', () => {
    vegetarianaAntes = vegetariana.entrada.checked;
  });
  ajustarVegetariana();

  const marcar = crearCasilla({
    tipo: 'radio',
    nombre: 'no-encaja',
    valor: 'marcar',
    titulo: 'Marcarlo al final',
    ayuda: 'Atenuado y con el motivo.',
    marcada: !actual.ocultar,
  });
  const ocultar = crearCasilla({
    tipo: 'radio',
    nombre: 'no-encaja',
    valor: 'ocultar',
    titulo: 'Ocultarlo',
    ayuda: 'No sale en Productos de temporada ni en el Recetario típico.',
    marcada: actual.ocultar,
  });

  const guardar = el('button', { class: 'boton boton--primario boton--ajustado', type: 'submit', 'data-escribe': true }, 'Guardar');

  /** @param {SubmitEvent} evento */
  async function alEnviar(evento) {
    evento.preventDefault();
    if (guardar.disabled) return;
    aviso.replaceChildren();
    // Una casilla desactivada no se envía en un formulario, pero aquí la leo
    // yo: vegetariana marcada por la vegana también cuenta (el servidor la
    // guarda igual, y así textoDietas() la quita sola).
    const resultado = validarAlimentacion({
      dietas: dietas.filter(({ entrada }) => entrada.checked).map(({ entrada }) => entrada.name),
      ocultar: ocultar.entrada.checked,
    });
    if (!resultado.ok) {
      aviso.replaceChildren(crearAviso({ mensaje: Object.values(resultado.errores)[0] }));
      return;
    }
    ponerCargando(guardar, true);
    try {
      const { usuario: nuevo } = await api.patch('/yo/alimentacion', resultado.datos);
      ponerUsuario(nuevo);
      aviso.replaceChildren(crearAviso({ tipo: 'exito', mensaje: '✓ Guardado.' }));
    } catch (error) {
      aviso.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, 'No se han podido guardar tus preferencias.') }));
    } finally {
      ponerCargando(guardar, false);
    }
  }

  return el(
    'form',
    { class: 'formulario', novalidate: true, onsubmit: alEnviar },
    el(
      'p',
      { class: 'tono--tenue' },
      'Productos de temporada y el Recetario típico te marcan lo que no encaja, y el Ayudante lo tiene en cuenta. Son tuyas: no cambian las de tu casa.'
    ),
    el(
      'fieldset',
      { class: 'alimentacion__grupo' },
      el('legend', { class: 'titulo-seccion' }, 'Tu alimentación'),
      dietas.map(({ casilla }) => casilla)
    ),
    el(
      'fieldset',
      { class: 'alimentacion__grupo' },
      el('legend', { class: 'titulo-seccion' }, 'Lo que no encaje'),
      marcar.casilla,
      ocultar.casilla
    ),
    el(
      'p',
      { class: 'casilla__ayuda tono--tenue' },
      'Sin gluten y sin lactosa: lo que dice la app es orientativo. Mira siempre la etiqueta de lo que compras.'
    ),
    aviso,
    el('div', { class: 'seccion__acciones' }, guardar)
  );
}
