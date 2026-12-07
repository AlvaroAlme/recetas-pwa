/**
 * @file Una línea del ticket (LineaTicket, DISENO_UI §3.3): corregirla,
 * eliminarla o confirmarla. Confirmada, se ve en una línea:
 * "✓ Leche · 6 l · Despensa — Toca para editar". No llamo a la API: cambio
 * la línea y aviso a la pantalla con alCambiar y alEliminar.
 *
 * Fase 18 (D-65): cada línea lleva su categoría, propuesta por el nombre
 * (el prompt del ticket no cambia) y en un <select> para cambiarla.
 *
 * D-79: y su caducidad, opcional, con tres atajos (+3 días, +1 semana,
 * +1 mes) para no abrir el calendario en cada línea. Claude no la adivina.
 */
import { categoriaPorNombre } from '/compartido/categorias.js';
import { CATEGORIAS_PRODUCTO, ETIQUETAS_CATEGORIA, UBICACIONES, UNIDADES } from '/compartido/constantes.js';
import { hoyIso, isoATexto, sumarDias } from '/compartido/fechas.js';
import { formatearCantidad } from '/compartido/formato.js';
import { ETIQUETAS_UBICACION, listarUbicaciones, ubicacionesPosibles } from '/compartido/ubicaciones.js';
import { validarProducto } from '/compartido/validacion.js';
import { el } from '../dom.js';
import { conMarca, crearCampo, crearSelector, elegirEnSelector, ponerErrorCampo, recomendarEnSelector } from './ui/index.js';

/**
 * Una línea del ticket mientras la reviso.
 * @typedef {Object} Linea
 * @property {string} nombre
 * @property {string} cantidad Tal cual está en el campo ("0,5").
 * @property {string} unidad
 * @property {string | null} ubicacion null = aún sin elegir.
 * @property {readonly string[]} posibles Dónde puede ir (para preguntar).
 * @property {import('/compartido/constantes.js').Categoria} categoria (D-65)
 * @property {boolean} categoriaAMano true si la ha cambiado la persona: ya no sigue al nombre.
 * @property {string | null} fechaCaducidad AAAA-MM-DD, o null si no la has puesto (D-79).
 * @property {boolean} confirmada
 */

/**
 * Paso un producto de Claude a una línea. La ubicación sale de mi
 * diccionario si conoce el alimento y, si no, de lo que diga Claude. Solo la
 * propongo si hay UNA; con varias, la línea pregunta (§7.2).
 * @param {{ nombre: string, cantidad: number, unidad: string, ubicacionesPosibles: string[] }} producto
 * @returns {Linea}
 */
export function crearLinea(producto) {
  const delDiccionario = ubicacionesPosibles(producto.nombre);
  const posibles = delDiccionario.length > 0 ? delDiccionario : producto.ubicacionesPosibles;
  return {
    nombre: producto.nombre,
    cantidad: String(producto.cantidad).replace('.', ','),
    unidad: producto.unidad,
    ubicacion: posibles.length === 1 ? posibles[0] : null,
    posibles,
    categoria: categoriaPorNombre(producto.nombre),
    categoriaAMano: false,
    fechaCaducidad: null,
    confirmada: false,
  };
}

/**
 * Compruebo la línea con el MISMO validarProducto() que el servidor (D-40).
 * @param {Linea} linea
 * @returns {import('/compartido/validacion.js').ResultadoProducto}
 */
export function problemaLinea(linea) {
  return validarProducto({
    nombre: linea.nombre,
    cantidad: Number(linea.cantidad.replace(',', '.')),
    unidad: linea.unidad,
    ubicacion: linea.ubicacion,
    fechaCaducidad: linea.fechaCaducidad,
    categoria: linea.categoria,
  });
}

/**
 * Los atajos de la caducidad (D-79): días que suman a hoy. "+1 mes" son 30
 * días; para algo más justo ya está el calendario.
 */
const ATAJOS_CADUCIDAD = Object.freeze([
  { texto: '+3 días', dias: 3 },
  { texto: '+1 semana', dias: 7 },
  { texto: '+1 mes', dias: 30 },
]);

/**
 * @param {{ linea: Linea, numero: number, alCambiar: () => void, alEliminar: () => void }} opciones
 *   numero: para que los radios de cada línea tengan su propio name.
 * @returns {HTMLElement}
 */
export function crearLineaTicket({ linea, numero, alCambiar, alEliminar }) {
  const articulo = el('article', { class: 'tarjeta linea-ticket' });

  /** Confirmada, en una línea; si no, con sus campos. */
  function pintar() {
    articulo.replaceChildren(...(linea.confirmada ? vistaCompacta() : vistaEdicion()));
  }

  function vistaCompacta() {
    const cantidad = formatearCantidad(Number(linea.cantidad.replace(',', '.')), linea.unidad);
    const caduca = linea.fechaCaducidad ? ` · caduca el ${isoATexto(linea.fechaCaducidad)}` : '';
    return [
      el(
        'button',
        { class: 'linea-ticket__resumen', type: 'button', onclick: editar },
        el('span', {}, conMarca(`✓ ${linea.nombre} · ${cantidad} · ${ETIQUETAS_UBICACION[linea.ubicacion]}${caduca}`)),
        el('span', { class: 'tono--tenue' }, 'Toca para editar')
      ),
    ];
  }

  /** Al tocar una línea confirmada: vuelve a editarse y deja de contar como confirmada. */
  function editar() {
    linea.confirmada = false;
    pintar();
    articulo.querySelector('input').focus();
    alCambiar();
  }

  function vistaEdicion() {
    const nombre = crearCampo({
      etiqueta: 'Producto',
      nombre: `nombre-${numero}`,
      valor: linea.nombre,
      atributos: { maxlength: 80, autocomplete: 'off', autocapitalize: 'sentences', oninput: alEscribirNombre },
    });
    const cantidad = crearCampo({
      etiqueta: 'Cantidad',
      nombre: `cantidad-${numero}`,
      valor: linea.cantidad,
      atributos: {
        inputmode: 'decimal',
        autocomplete: 'off',
        oninput: (evento) => {
          linea.cantidad = evento.target.value;
          alCambiar();
        },
      },
    });
    const unidad = crearSelector({
      leyenda: 'Unidad',
      nombre: `unidad-${numero}`,
      opciones: UNIDADES.map((valor) => ({ valor, etiqueta: valor })),
      seleccionado: linea.unidad,
      alCambiar: (valor) => {
        linea.unidad = valor;
        alCambiar();
      },
    });
    const pregunta = el('div', { class: 'pregunta', role: 'status' });
    const ubicacion = crearSelector({
      leyenda: 'Ubicación',
      nombre: `ubicacion-${numero}`,
      opciones: UBICACIONES.map((valor) => ({ valor, etiqueta: ETIQUETAS_UBICACION[valor] })),
      seleccionado: linea.ubicacion,
      alCambiar: (valor) => {
        linea.ubicacion = valor;
        ponerErrorCampo(ubicacion, null);
        actualizarPregunta();
        alCambiar();
      },
    });
    // La categoría (D-65), en un <select> nativo: diez chips por línea harían el ticket eterno.
    const categoria = crearCampo({
      etiqueta: 'Categoría',
      nombre: `categoria-${numero}`,
      elemento: 'select',
      valor: linea.categoria,
      opciones: CATEGORIAS_PRODUCTO.map((valor) => ({ valor, etiqueta: ETIQUETAS_CATEGORIA[valor] })),
      atributos: {
        onchange: (evento) => {
          linea.categoria = evento.target.value;
          linea.categoriaAMano = true;
          alCambiar();
        },
      },
    });
    // La caducidad (D-79), opcional, como en Nuevo producto (P-05).
    const caducidad = crearCampo({
      etiqueta: ['Caducidad ', el('span', { class: 'campo__opcional' }, '(opcional)')],
      nombre: `caducidad-${numero}`,
      valor: linea.fechaCaducidad ?? undefined,
      atributos: { type: 'date', oninput: (evento) => ponerFecha(evento.target.value || null) },
    });
    // Un grupo con nombre: el lector oye "Caduca dentro de, grupo, +3 días,
    // botón" (si el botón tuviera otro nombre, no casaría con lo que se ve).
    const atajos = el(
      'div',
      { class: 'linea-ticket__atajos', role: 'group', 'aria-label': 'Caduca dentro de' },
      ATAJOS_CADUCIDAD.map((atajo) =>
        el(
          'button',
          {
            class: 'boton boton--secundario boton--ajustado',
            type: 'button',
            onclick: () => {
              const fecha = sumarDias(hoyIso(), atajo.dias);
              caducidad.querySelector('input').value = fecha;
              ponerFecha(fecha);
            },
          },
          atajo.texto
        )
      )
    );
    const CAMPOS = [
      ['nombre', nombre],
      ['cantidad', cantidad],
      ['unidad', unidad],
      ['ubicacion', ubicacion],
      ['categoria', categoria],
      ['fechaCaducidad', caducidad],
    ];

    /**
     * Guardo la fecha en la línea (del calendario o de un atajo) y quito el
     * error si lo había.
     * @param {string | null} fecha
     */
    function ponerFecha(fecha) {
      linea.fechaCaducidad = fecha;
      ponerErrorCampo(caducidad, null);
      alCambiar();
    }

    /** "¿Dónde lo guardas?" si aún no hay ubicación y puede ir en varias. */
    function actualizarPregunta() {
      const hayQuePreguntar = linea.ubicacion === null && linea.posibles.length > 1;
      recomendarEnSelector(ubicacion, hayQuePreguntar ? linea.posibles : []);
      const texto = hayQuePreguntar ? `«${linea.nombre}» puede ir en ${listarUbicaciones(linea.posibles)}.` : '';
      // Solo cambio el recuadro si cambia la pregunta: el lector la anuncia una vez.
      if (pregunta.dataset.texto !== texto) {
        pregunta.dataset.texto = texto;
        pregunta.replaceChildren(...(texto ? [el('strong', {}, '¿Dónde lo guardas?'), el('p', {}, texto)] : []));
      }
    }

    /** Con cada letra recalculo dónde puede ir; si solo hay un sitio y no había elegido, lo marco. */
    function alEscribirNombre(evento) {
      linea.nombre = evento.target.value;
      const delDiccionario = ubicacionesPosibles(linea.nombre);
      if (delDiccionario.length > 0) linea.posibles = delDiccionario;
      if (linea.ubicacion === null && linea.posibles.length === 1) {
        linea.ubicacion = linea.posibles[0];
        elegirEnSelector(ubicacion, linea.ubicacion);
      }
      // La categoría sigue al nombre mientras no la hayas cambiado tú.
      if (!linea.categoriaAMano) {
        linea.categoria = categoriaPorNombre(linea.nombre);
        categoria.querySelector('select').value = linea.categoria;
      }
      actualizarPregunta();
      alCambiar();
    }

    function confirmar() {
      const resultado = problemaLinea(linea);
      const errores = resultado.ok ? {} : resultado.errores;
      let primero = null;
      for (const [clave, campo] of CAMPOS) {
        ponerErrorCampo(campo, errores[clave]);
        if (errores[clave] && !primero) primero = campo;
      }
      if (primero) {
        // En la ubicación, el foco va al primer chip recomendado (§7.2).
        (primero.querySelector('.chip--recomendado')?.control ?? primero.querySelector('input')).focus();
        return;
      }
      linea.nombre = resultado.datos.nombre;
      linea.confirmada = true;
      pintar();
      articulo.querySelector('button').focus();
      alCambiar();
    }

    const acciones = el(
      'div',
      { class: 'linea-ticket__acciones' },
      el('button', { class: 'boton boton--fantasma boton--ajustado', type: 'button', onclick: alEliminar }, 'Eliminar'),
      el('button', { class: 'boton boton--secundario boton--ajustado', type: 'button', onclick: confirmar }, conMarca('✓ Confirmar'))
    );
    actualizarPregunta();
    return [nombre, cantidad, unidad, el('div', {}, pregunta, ubicacion), categoria, el('div', {}, caducidad, atajos), acciones];
  }

  pintar();
  return articulo;
}