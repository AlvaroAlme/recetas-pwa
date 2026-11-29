/**
 * @file Pantalla Recetas (P-09, sin IA, D-48): el recetario de mi casa.
 * Desde la fase 16 (D-63):
 * - Chips en una fila que se desliza de lado: "Todas · N", "Favoritas · N",
 *   "Puedo hacerla ya · N" y "Del Ayudante · N".
 * - A la derecha, el icono de ordenar: Recientes (por defecto), Más rápidas
 *   (sin tiempo, al final) y A-Z.
 * - Cada receta con su tiempo, dificultad y raciones, y "Tienes todo" o
 *   "Falta: cebolla y ajo", calculado con el inventario de la casa.
 *
 * El filtro y el orden van en la URL (/recetas?filtro=puedo&orden=rapidas):
 * al volver de una receta con "Atrás", sigues donde estabas. Cambiar de
 * filtro o de orden no vuelve a pedir nada: solo vuelve a pintar la lista.
 */
import { ingredientesQueFaltan } from '/compartido/cocina.js';
import { partesReceta } from '/compartido/formato.js';
import { api, mensajeDeError } from '../api.js';
import { crearIcono } from '../componentes/iconos.js';
import { crearMenuFiltro } from '../componentes/menuFiltro.js';
import { conMarca, crearAviso, crearCarga, crearFila, crearSelector, crearSinConexion, crearVacio } from '../componentes/ui/index.js';
import { el } from '../dom.js';
import { tomarMensaje } from '../router.js';
import { cargarInventarioCompleto } from './receta.js';

/** @typedef {'todas' | 'favoritas' | 'puedo' | 'ayudante'} FiltroRecetas */
/** @typedef {'recientes' | 'rapidas' | 'az'} OrdenRecetas */

/** @type {{ valor: FiltroRecetas, etiqueta: string }[]} */
const FILTROS = [
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'favoritas', etiqueta: 'Favoritas' },
  { valor: 'puedo', etiqueta: 'Puedo hacerla ya' },
  { valor: 'ayudante', etiqueta: 'Del Ayudante' },
];

/** @type {{ valor: OrdenRecetas, etiqueta: string }[]} */
const ORDENES = [
  { valor: 'recientes', etiqueta: 'Recientes' },
  { valor: 'rapidas', etiqueta: 'Más rápidas' },
  { valor: 'az', etiqueta: 'A-Z' },
];

/** Cuántos nombres digo en "Falta: …"; con más, "Faltan N ingredientes". */
const MAX_NOMBRES_FALTA = 2;

/** "cebolla y ajo": une una lista como se dice en español. */
const listaEnEspanol = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

/**
 * "4 raciones", "1 ración", o nada si no lo sé.
 * @param {number | null} raciones
 * @returns {string | null}
 */
function textoRaciones(raciones) {
  if (raciones === null) return null;
  return raciones === 1 ? '1 ración' : `${raciones} raciones`;
}

/**
 * Ordeno una copia (sort cambia el array, y el de la API lo quiero intacto).
 * Recientes es el orden en que llegan. En "Más rápidas", las que no tienen
 * tiempo van al final, en su orden de siempre.
 * @param {any[]} recetas
 * @param {OrdenRecetas} orden
 */
function ordenar(recetas, orden) {
  const copia = [...recetas];
  if (orden === 'rapidas') copia.sort((x, y) => (x.minutos ?? Infinity) - (y.minutos ?? Infinity));
  if (orden === 'az') copia.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es', { sensitivity: 'base' }));
  return copia;
}

/**
 * @param {{ consulta: URLSearchParams }} entrada
 * @returns {import('../router.js').Vista}
 */
export function pantallaRecetas({ consulta }) {
  // "«Tortilla» borrada." si vengo de borrar una receta.
  const mensaje = tomarMensaje();
  // Lo que viene en la URL lo valido: lo que no existe, como si no viniera.
  /** @type {FiltroRecetas} */
  let filtro = FILTROS.some(({ valor }) => valor === consulta.get('filtro')) ? /** @type {FiltroRecetas} */ (consulta.get('filtro')) : 'todas';
  /** @type {OrdenRecetas} */
  let orden = ORDENES.some(({ valor }) => valor === consulta.get('orden')) ? /** @type {OrdenRecetas} */ (consulta.get('orden')) : 'recientes';

  /** @type {any[] | null} Las recetas tal como llegan de la API. */
  let recetas = null;
  /** @type {{ productos: any[], tuppers: any[] } | null} null si no se ha podido cargar. */
  let inventario = null;
  /** @type {Map<number, any[]>} Lo que le falta a cada receta, calculado una vez. */
  let faltan = new Map();

  const zona = el('div');
  const botonNueva = el('a', { class: 'boton boton--primario', href: '/receta/nueva' }, conMarca('+ Receta'));

  // Las cuentas de los chips (" · 12"): las relleno al pintar.
  const cuentas = new Map(FILTROS.map(({ valor }) => [valor, el('span', { class: 'chip__cuenta' })]));
  const selector = crearSelector({
    leyenda: 'Qué recetas enseñar',
    nombre: 'filtro-recetas',
    leyendaVisible: false,
    opciones: FILTROS.map(({ valor, etiqueta }) => ({ valor, etiqueta: el('span', {}, etiqueta, cuentas.get(valor)) })),
    seleccionado: filtro,
    alCambiar: (valor) => {
      filtro = /** @type {FiltroRecetas} */ (valor);
      cambiarVista();
    },
  });
  // La fila de chips se desliza de lado; el menú de ordenar, fuera de ella, no.
  const fila = el('div', { class: 'recetas__chips' }, selector);
  // Un menú con un solo grupo, de radios (D-63; desde D-65 los menús van por grupos).
  const menuOrden = crearMenuFiltro({
    leyenda: 'Ordenar',
    icono: 'ordenar',
    grupos: [{ clave: 'orden', leyenda: 'Ordenar', unica: true, porDefecto: 'recientes', opciones: ORDENES, elegidas: [orden] }],
    alCambiar: (_clave, [valor]) => {
      orden = /** @type {OrdenRecetas} */ (valor);
      cambiarVista();
    },
  });

  async function cargar() {
    zona.replaceChildren(crearCarga('Cargando…'));
    // allSettled: si falla el inventario, la lista sale igual (sin "Falta: …").
    const [respuesta, deCasa] = await Promise.allSettled([api.get('/recetas'), cargarInventarioCompleto()]);
    if (respuesta.status === 'rejected') {
      zona.replaceChildren(crearError(respuesta.reason));
      return;
    }
    recetas = respuesta.value.recetas;
    inventario = deCasa.status === 'fulfilled' ? deCasa.value : null;
    faltan = new Map(
      inventario ? recetas.map((receta) => [receta.id, ingredientesQueFaltan(receta.ingredientes, inventario.productos, inventario.tuppers)]) : []
    );
    pintar();
    traerChipALaVista();
  }

  /** ¿Entra esta receta en el filtro elegido? */
  function pasaFiltro(receta, cual = filtro) {
    if (cual === 'favoritas') return receta.favorita;
    if (cual === 'ayudante') return receta.origen === 'ayudante';
    // Sin inventario no sé qué puedo hacer: no enseño ninguna antes que mentir.
    if (cual === 'puedo') return faltan.get(receta.id)?.length === 0;
    return true;
  }

  /** Pinto la lista con lo que ya tengo, sin volver a pedirlo. */
  function pintar() {
    if (!recetas) return;
    for (const { valor } of FILTROS) {
      // Sin inventario, "Puedo hacerla ya" va sin número: no lo sé.
      const sinNumero = valor === 'puedo' && !inventario;
      const numero = recetas.filter((receta) => pasaFiltro(receta, valor)).length;
      cuentas.get(valor).replaceChildren(...(sinNumero ? [] : [' ', el('span', { 'aria-hidden': 'true' }, '·'), ` ${numero}`]));
    }
    if (recetas.length === 0) {
      zona.replaceChildren(crearVacioTodas());
      return;
    }
    const visibles = ordenar(recetas.filter((receta) => pasaFiltro(receta)), orden);
    zona.replaceChildren(visibles.length === 0 ? crearVacioFiltro() : el('ul', { class: 'lista' }, visibles.map(crearFilaReceta)));
  }

  /**
   * Una receta: el nombre (con su estrella si es favorita), "40 min · Fácil
   * · 4 raciones" en gris y la etiqueta de lo que falta.
   * @param {any} receta
   */
  function crearFilaReceta(receta) {
    const datos = [...partesReceta(receta), textoRaciones(receta.raciones)].filter(Boolean).join(' · ');
    return crearFila({
      href: `/receta/${receta.id}`,
      titulo: receta.favorita
        ? [el('span', { class: 'fila__estrella' }, crearIcono('estrella')), el('span', { class: 'solo-lector' }, 'Favorita: '), receta.nombre]
        : receta.nombre,
      lugar: datos || undefined,
      ...etiquetaFalta(receta),
    });
  }

  /**
   * "Tienes todo" (la etiqueta verde) o "Falta: cebolla y ajo" / "Faltan 4
   * ingredientes" (naranja). Sin inventario, nada.
   * @param {any} receta
   * @returns {{ subtitulo?: string, tono?: string }}
   */
  function etiquetaFalta(receta) {
    const lista = faltan.get(receta.id);
    if (!lista) return {};
    if (lista.length === 0) return { subtitulo: 'Tienes todo', tono: 'tenue' };
    if (lista.length > MAX_NOMBRES_FALTA) return { subtitulo: `Faltan ${lista.length} ingredientes`, tono: 'aviso' };
    const nombres = lista.map((ingrediente) => ingrediente.nombre.toLocaleLowerCase('es'));
    return { subtitulo: `Falta: ${listaEnEspanol.format(nombres)}`, tono: 'aviso' };
  }

  /**
   * Cambio la URL sin añadir historial y vuelvo a pintar. El foco se queda
   * donde estaba (en el chip o en el menú).
   */
  function cambiarVista() {
    const nueva = new URLSearchParams();
    if (filtro !== 'todas') nueva.set('filtro', filtro);
    if (orden !== 'recientes') nueva.set('orden', orden);
    const texto = nueva.toString();
    history.replaceState(history.state, '', texto ? `/recetas?${texto}` : '/recetas');
    pintar();
    traerChipALaVista();
  }

  /** Si el chip elegido está fuera de la fila (se desliza), lo traigo a la vista. */
  function traerChipALaVista() {
    const elegido = selector.querySelector('input:checked + .chip');
    elegido?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function crearVacioTodas() {
    return crearVacio({
      titulo: 'Aún no tienes recetas',
      descripcion: 'Escribe las que cocinas a menudo y Stockpot te dirá qué te falta antes de ponerte.',
      accion: el('a', { class: 'boton boton--secundario boton--ajustado', href: '/receta/nueva' }, conMarca('+ Receta')),
    });
  }

  /** Vacío con un filtro: por qué no hay nada y qué hacer. */
  function crearVacioFiltro() {
    if (filtro === 'favoritas') {
      return crearVacio({ titulo: 'Ninguna favorita todavía', descripcion: 'Marca la estrella de una receta para tenerla aquí.' });
    }
    if (filtro === 'ayudante') {
      return crearVacio({ titulo: 'Aún no has guardado ninguna del Ayudante', descripcion: 'Pídele ideas y guarda las que te gusten.' });
    }
    if (!inventario) {
      return crearVacio({ titulo: 'No sé qué tienes en casa', descripcion: 'No se ha podido cargar el inventario. Vuelve a intentarlo en un momento.' });
    }
    return crearVacio({
      titulo: 'No hay ninguna que puedas hacer ya',
      descripcion: 'Te falta algo en todas. Mira la lista de la compra.',
      accion: el('a', { class: 'boton boton--secundario boton--ajustado', href: '/lista' }, 'Ir a la lista'),
    });
  }

  /** @param {import('../api.js').ErrorApi} error */
  function crearError(error) {
    if (error.codigo === 'SIN_CONEXION') return crearSinConexion(cargar);
    return crearAviso({
      mensaje: mensajeDeError(error, 'No se han podido cargar las recetas.'),
      accion: el('button', { class: 'boton boton--secundario boton--ajustado', type: 'button', onclick: cargar }, 'Reintentar'),
    });
  }

  cargar();

  return {
    titulo: 'Recetas',
    contenido: el(
      'div',
      { class: 'recetas' },
      mensaje && crearAviso({ tipo: 'exito', mensaje: `✓ ${mensaje}` }),
      el('div', { class: 'recetas__filtros' }, fila, menuOrden.elemento),
      zona
    ),
    pie: [botonNueva],
  };
}
