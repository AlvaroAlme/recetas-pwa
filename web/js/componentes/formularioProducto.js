/**
 * @file Formulario de alta y edición de un producto (FormularioProducto.tsx
 * de Expo), con la regla "¿Dónde lo guardas?" (DISENO_UI §7.2).
 *
 * Valido con validarProducto(), EL MISMO que usa el servidor (D-40): mismas
 * reglas y mismos mensajes. Aquí no llamo a la API: me pasan alGuardar() y
 * la pantalla decide qué hacer (crear o editar).
 *
 * Fase 18 (D-65): la categoría, en chips. Se elige sola al escribir el nombre
 * (la del historial de la casa si eliges una sugerencia; si no, la del
 * nombre) hasta que pulses una tú.
 *
 * Fase 22 (D-69): para añadir varios de golpe, la pantalla me usa también
 * como "molde": validar() da los datos sin guardarlos, vaciar() me deja
 * listo para el siguiente (con la misma ubicación), cargar() me rellena con
 * uno apilado para editarlo y estaVacio() dice si hay algo escrito. Con
 * permitirVacio, "Añadir" vacío no da error: guarda solo lo apilado.
 */
import { categoriaPorNombre } from '/compartido/categorias.js';
import { CATEGORIAS_PRODUCTO, ETIQUETAS_CATEGORIA, UBICACIONES, UNIDADES } from '/compartido/constantes.js';
import { ETIQUETAS_UBICACION, listarUbicaciones, ubicacionesPosibles } from '/compartido/ubicaciones.js';
import { validarProducto } from '/compartido/validacion.js';
import { mensajeDeError } from '../api.js';
import { el } from '../dom.js';
import { sugerirNombres } from './sugerenciasNombre.js';
import {
  crearAutocompletar,
  crearAviso,
  crearCampo,
  crearSelector,
  elegirEnSelector,
  leerSelector,
  ponerCargando,
  ponerErrorCampo,
  recomendarEnSelector,
} from './ui/index.js';

/**
 * @param {{
 *   inicial?: import('/compartido/validacion.js').DatosProducto,
 *   ubicacionSugerida?: string,
 *   textoBoton: string,
 *   alGuardar: (datos: import('/compartido/validacion.js').DatosProducto | null) => Promise<void>,
 *   buscarHistorial?: (texto: string) => Promise<{ nombre: string, unidad: string, ubicacion: string, categoria: string }[]>,
 *   permitirVacio?: () => boolean
 * }} opciones inicial: los datos al editar (sin él, es un alta).
 *   ubicacionSugerida: la pestaña desde la que se pulsó "+ Producto".
 *   permitirVacio: si da true y no hay nada escrito, "Añadir" llama a
 *   alGuardar(null) en vez de pedir el nombre (hay productos apilados, D-69).
 * @returns {{
 *   formulario: HTMLFormElement,
 *   boton: HTMLButtonElement,
 *   validar: () => import('/compartido/validacion.js').DatosProducto | null,
 *   vaciar: (opciones?: { mantenerUbicacion?: boolean }) => void,
 *   cargar: (datos: import('/compartido/validacion.js').DatosProducto) => void,
 *   estaVacio: () => boolean
 * }} El botón va aparte porque la pantalla lo pone en el pie.
 */
export function crearFormularioProducto({ inicial, ubicacionSugerida, textoBoton, alGuardar, buscarHistorial, permitirVacio }) {
  const esNuevo = !inicial;
  const idFormulario = 'formulario-producto';
  // La ubicación que el usuario ha pulsado a mano (null = aún no ha elegido).
  let elegidaAMano = inicial?.ubicacion ?? null;
  // true si la ubicación la ha puesto una sugerencia del historial, no el usuario.
  let ubicacionDeSugerencia = false;
  // Lo mismo con la categoría (D-65). Al editar, la del producto ya está decidida.
  let categoriaAMano = inicial?.categoria ?? null;
  let categoriaDeSugerencia = false;
  let guardando = false;

  const avisoGeneral = el('div');
  const nombre = crearCampo({
    etiqueta: 'Nombre',
    nombre: 'nombre',
    valor: inicial?.nombre,
    atributos: {
      placeholder: 'Ej. Pechuga de pollo',
      maxlength: 80,
      autocapitalize: 'sentences',
      autocomplete: 'off',
      oninput: alEscribirNombre,
    },
  });
  crearAutocompletar(nombre, { buscar: (texto) => sugerirNombres(texto, buscarHistorial), alElegir: alElegirSugerencia });

  const cantidad = crearCampo({
    etiqueta: 'Cantidad',
    nombre: 'cantidad',
    valor: inicial ? String(inicial.cantidad).replace('.', ',') : undefined,
    atributos: { placeholder: 'Ej. 500', inputmode: 'decimal', autocomplete: 'off' },
  });
  const unidad = crearSelector({
    leyenda: 'Unidad',
    nombre: 'unidad',
    opciones: UNIDADES.map((valor) => ({ valor, etiqueta: valor })),
    seleccionado: inicial?.unidad ?? 'unidades',
  });
  const pregunta = el('div', { class: 'pregunta', role: 'status' });
  const ubicacion = crearSelector({
    leyenda: 'Ubicación',
    nombre: 'ubicacion',
    opciones: UBICACIONES.map((valor) => ({ valor, etiqueta: ETIQUETAS_UBICACION[valor] })),
    seleccionado: inicial?.ubicacion ?? null,
    alCambiar: (valor) => {
      ubicacionDeSugerencia = false;
      elegidaAMano = valor;
      ponerErrorCampo(ubicacion, null);
      actualizarUbicacion();
    },
  });
  const categoria = crearSelector({
    leyenda: 'Categoría',
    nombre: 'categoria',
    opciones: CATEGORIAS_PRODUCTO.map((valor) => ({ valor, etiqueta: ETIQUETAS_CATEGORIA[valor] })),
    seleccionado: inicial?.categoria ?? 'otros',
    alCambiar: (valor) => {
      categoriaDeSugerencia = false;
      categoriaAMano = valor;
    },
  });
  const caducidad = crearCampo({
    etiqueta: ['Caducidad ', el('span', { class: 'campo__opcional' }, '(opcional)')],
    nombre: 'caducidad',
    valor: inicial?.fechaCaducidad ?? undefined,
    atributos: { type: 'date' },
  });
  const quitarFecha = el(
    'button',
    {
      class: 'boton boton--fantasma boton--ajustado',
      type: 'button',
      onclick: () => {
        caducidad.querySelector('input').value = '';
      },
    },
    'Quitar fecha'
  );
  // type="submit" con form="…": envía el formulario aunque esté fuera de él (en el pie).
  const boton = el('button', { class: 'boton boton--primario', type: 'submit', form: idFormulario, 'data-escribe': true }, textoBoton);

  // Los campos en el orden de la pantalla: así el foco va al PRIMERO que falla.
  const CAMPOS = [
    ['nombre', nombre],
    ['cantidad', cantidad],
    ['unidad', unidad],
    ['ubicacion', ubicacion],
    ['categoria', categoria],
    ['fechaCaducidad', caducidad],
  ];

  /**
   * La regla de "¿Dónde lo guardas?". Se ejecuta con cada letra del nombre.
   * Una ubicación posible → la marco. Ninguna → la de la pestaña de la que
   * vengo. Varias y es un alta → no marco nada y pregunto.
   */
  function actualizarUbicacion() {
    const posibles = ubicacionesPosibles(nombre.querySelector('input').value);
    const hayQuePreguntar = esNuevo && posibles.length > 1 && elegidaAMano === null;

    if (elegidaAMano === null) {
      elegirEnSelector(ubicacion, hayQuePreguntar ? null : (posibles[0] ?? ubicacionSugerida ?? null));
    }
    recomendarEnSelector(ubicacion, hayQuePreguntar ? posibles : []);

    // Solo cambio el recuadro cuando cambia la pregunta: así el lector la
    // anuncia una vez, no con cada letra.
    const texto = hayQuePreguntar ? `Puede ir en ${listarUbicaciones(posibles)}.` : '';
    if (pregunta.dataset.texto !== texto) {
      pregunta.dataset.texto = texto;
      pregunta.replaceChildren(...(texto ? [el('strong', {}, '¿Dónde lo guardas?'), el('p', {}, texto)] : []));
    }
  }

  /**
   * Si cambio el nombre después de elegir algo del historial, la ubicación
   * de esa sugerencia ya no vale: la olvido y vuelve a mandar la regla.
   */
  function alEscribirNombre() {
    if (ubicacionDeSugerencia) {
      elegidaAMano = null;
      ubicacionDeSugerencia = false;
    }
    if (categoriaDeSugerencia) {
      categoriaAMano = null;
      categoriaDeSugerencia = false;
    }
    actualizarUbicacion();
    actualizarCategoria();
  }

  /**
   * La categoría que va sola (D-65): mientras no hayas pulsado ninguna, la
   * del nombre que llevas escrito ("Espinacas" → Verduras). Sin nombre, "Otros".
   */
  function actualizarCategoria() {
    if (categoriaAMano !== null) return;
    elegirEnSelector(categoria, categoriaPorNombre(nombre.querySelector('input').value));
  }

  /**
   * Al elegir una sugerencia. Si viene del historial, propongo su unidad y su
   * ubicación de la última vez (se pueden cambiar). Después paso a la cantidad.
   * @param {import('./ui/index.js').Sugerencia} sugerencia
   */
  function alElegirSugerencia(sugerencia) {
    if (sugerencia.datos) {
      elegirEnSelector(unidad, sugerencia.datos.unidad);
      elegidaAMano = sugerencia.datos.ubicacion;
      ubicacionDeSugerencia = true;
      elegirEnSelector(ubicacion, elegidaAMano);
      ponerErrorCampo(ubicacion, null);
      // La categoría que le dio la casa la última vez (D-65): manda sobre la del nombre.
      if (sugerencia.datos.categoria && (categoriaAMano === null || categoriaDeSugerencia)) {
        categoriaAMano = sugerencia.datos.categoria;
        categoriaDeSugerencia = true;
        elegirEnSelector(categoria, categoriaAMano);
      }
    }
    actualizarUbicacion();
    actualizarCategoria();
    cantidad.querySelector('input').focus();
  }

  /**
   * Enseña los errores de cada campo (y quita los que ya no están) y lleva
   * el foco al primero. En la ubicación, al primer chip recomendado.
   * @param {Record<string, string>} errores
   */
  function mostrarErrores(errores) {
    let primero = null;
    for (const [clave, campo] of CAMPOS) {
      ponerErrorCampo(campo, errores[clave]);
      if (errores[clave] && !primero) primero = campo;
    }
    if (errores.general) avisoGeneral.replaceChildren(crearAviso({ mensaje: errores.general }));
    const destino = primero?.querySelector('.chip--recomendado')?.control ?? primero?.querySelector('input');
    destino?.focus();
  }

  /** Lo que hay escrito, pasado por validarProducto() (no enseña nada). */
  function leerDatos() {
    const fecha = caducidad.querySelector('input').value;
    return validarProducto({
      nombre: nombre.querySelector('input').value,
      // En España escribimos "1,5": lo paso a 1.5. Vacío da 0 y el validador lo rechaza.
      cantidad: Number(cantidad.querySelector('input').value.replace(',', '.')),
      unidad: leerSelector(unidad),
      ubicacion: leerSelector(ubicacion),
      fechaCaducidad: fecha === '' ? null : fecha,
      categoria: leerSelector(categoria),
    });
  }

  /**
   * ¿No hay nada escrito? Miro lo que escribe la persona (nombre, cantidad y
   * fecha): la unidad, la ubicación y la categoría siempre tienen algo.
   */
  function estaVacio() {
    const vacio = (campo) => campo.querySelector('input').value.trim() === '';
    return vacio(nombre) && vacio(cantidad) && vacio(caducidad);
  }

  /**
   * Compruebo lo escrito y enseño los errores. Para "+ Añadir otro" (D-69).
   * @returns {import('/compartido/validacion.js').DatosProducto | null} Los datos, o null si algo falla.
   */
  function validar() {
    avisoGeneral.replaceChildren();
    const resultado = leerDatos();
    mostrarErrores(resultado.ok ? {} : resultado.errores);
    return resultado.ok ? resultado.datos : null;
  }

  /**
   * Me dejo listo para el siguiente producto (D-69): sin nombre, cantidad ni
   * fecha; la unidad por defecto; la categoría vuelve a ir sola con el
   * nombre; y la ubicación, la misma (casi siempre se guarda todo en el
   * mismo sitio).
   * @param {{ mantenerUbicacion?: boolean }} [opciones]
   */
  function vaciar({ mantenerUbicacion = true } = {}) {
    const ubicacionAntes = leerSelector(ubicacion);
    nombre.querySelector('input').value = '';
    cantidad.querySelector('input').value = '';
    caducidad.querySelector('input').value = '';
    elegirEnSelector(unidad, 'unidades');
    categoriaAMano = null;
    categoriaDeSugerencia = false;
    elegidaAMano = mantenerUbicacion ? ubicacionAntes : null;
    ubicacionDeSugerencia = false;
    avisoGeneral.replaceChildren();
    mostrarErrores({});
    // Un "input" en el nombre: así el autocompletado olvida la búsqueda que
    // tuviera pendiente (si no, la pintaría encima, como pasó en la Lista).
    nombre.querySelector('input').dispatchEvent(new Event('input', { bubbles: true }));
  }

  /**
   * Me relleno con un producto apilado para editarlo (✎, D-69). Lo que trae
   * cuenta como elegido a mano: no lo cambian las reglas del nombre.
   * @param {import('/compartido/validacion.js').DatosProducto} datos
   */
  function cargar(datos) {
    nombre.querySelector('input').value = datos.nombre;
    cantidad.querySelector('input').value = String(datos.cantidad).replace('.', ',');
    caducidad.querySelector('input').value = datos.fechaCaducidad ?? '';
    elegirEnSelector(unidad, datos.unidad);
    elegidaAMano = datos.ubicacion;
    ubicacionDeSugerencia = false;
    elegirEnSelector(ubicacion, datos.ubicacion);
    categoriaAMano = datos.categoria;
    categoriaDeSugerencia = false;
    elegirEnSelector(categoria, datos.categoria);
    mostrarErrores({});
    actualizarUbicacion();
  }

  /** @param {SubmitEvent} evento */
  async function alEnviar(evento) {
    evento.preventDefault();
    if (guardando) return;
    avisoGeneral.replaceChildren();

    // Con productos apilados y nada escrito, guardo solo los apilados (D-69).
    let datos = null;
    if (!(permitirVacio?.() && estaVacio())) {
      const resultado = leerDatos();
      mostrarErrores(resultado.ok ? {} : resultado.errores);
      if (!resultado.ok) return;
      datos = resultado.datos;
    }

    guardando = true;
    ponerCargando(boton, true);
    try {
      await alGuardar(datos);
    } catch (error) {
      guardando = false;
      ponerCargando(boton, false);
      if (error.campos) {
        mostrarErrores(error.campos);
      } else {
        // Si el error trae un mensaje que le sirve al usuario (sin red, tarda
        // demasiado, ya no existe), lo enseño tal cual; si no, uno general.
        const mensajePropio = ['SIN_CONEXION', 'TIEMPO_AGOTADO', 'NO_EXISTE'].includes(error.codigo);
        avisoGeneral.replaceChildren(
          crearAviso({ mensaje: mensajeDeError(error, 'No se ha podido guardar el producto. Inténtalo de nuevo.') })
        );
      }
    }
  }

  const formulario = el(
    'form',
    { class: 'formulario', id: idFormulario, novalidate: true, onsubmit: alEnviar },
    avisoGeneral,
    nombre,
    cantidad,
    unidad,
    el('div', {}, pregunta, ubicacion),
    categoria,
    el('div', { class: 'formulario__fecha' }, caducidad, quitarFecha)
  );
  actualizarUbicacion();
  actualizarCategoria();
  return { formulario, boton, validar, vaciar, cargar, estaVacio };
}
