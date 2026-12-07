/**
 * @file Pantalla Inventario (P-04): lo que hay en casa (index.tsx de la app
 * Expo). Desde la fase 14 (D-61, con el cambio del autor del 2026-11-26), dos
 * vistas:
 * - "Todo · N": lo último que ha entrado, arriba. Con el icono de filtrar se
 *   eligen una o varias ubicaciones (Nevera, Despensa, Congelador).
 * - "Usar pronto · N": lo caducado y lo que caduca pronto de toda la casa,
 *   lo más urgente primero.
 *
 * Desde la fase 15 (D-62) vive en /inventario: '/' es Inicio (P-32). La
 * vista y el filtro van en la URL (/inventario?filtro=pronto,
 * /inventario?ubicacion=nevera&ubicacion=congelador): así, al volver de un
 * producto con "Atrás", sigues en la misma vista.
 *
 * Fase 18 (D-65): cada fila lleva el dibujo de su categoría, y el menú del
 * filtro tiene un segundo grupo, "Categoría" (?categoria=carne), que vale
 * también en "Usar pronto". Los tuppers no tienen categoría: con alguna
 * categoría elegida, no salen.
 *
 * D-79: una lupa junto al filtro abre un buscador. Filtra al escribir, sin
 * red, por un trozo del nombre (sin mayúsculas ni tildes), y se suma a la
 * vista y a los filtros. Va en la URL (?buscar=leche), pero no se recuerda.
 */
import { usarPronto } from '/compartido/cocina.js';
import { CATEGORIAS_PRODUCTO, ETIQUETAS_CATEGORIA, UBICACIONES } from '/compartido/constantes.js';
import { avisoCaducidad, formatearCantidad } from '/compartido/formato.js';
import { normalizar } from '/compartido/texto.js';
import { ETIQUETAS_UBICACION } from '/compartido/ubicaciones.js';
import { mensajeDeError } from '../api.js';
import { crearDibujo } from '../componentes/dibujos.js';
import { crearIcono } from '../componentes/iconos.js';
import { crearMenuFiltro } from '../componentes/menuFiltro.js';
import { conMarca, crearAviso, crearCampo, crearCarga, crearFila, crearMarca, crearSelector, crearSinConexion, crearVacio } from '../componentes/ui/index.js';
import { mostrarTickGuardado } from '../componentes/tickGuardado.js';
import { el } from '../dom.js';
import { tomarMensaje } from '../router.js';
import { leerCategorias, leerUbicaciones, recordarVistaInventario, urlInventario } from '../vistaInventario.js';
import { cargarInventarioCompleto } from './receta.js';

/**
 * Lo último que ha entrado, primero (D-61). fechaAlta llega como texto ISO,
 * que se ordena bien como texto; si dos entraron a la vez (un ticket), el id
 * más alto es el último.
 * @param {{ id: number, fechaAlta: string }} x
 * @param {{ id: number, fechaAlta: string }} y
 */
function porAlta(x, y) {
  return y.fechaAlta.localeCompare(x.fechaAlta) || y.id - x.id;
}

/**
 * @param {{ consulta: URLSearchParams }} entrada
 * @returns {import('../router.js').Vista}
 */
export function pantallaInventario({ consulta }) {
  // "Producto añadido.", "Cambios guardados."… si vengo de guardar algo.
  const mensaje = tomarMensaje();
  // D-58: si trae tick, no hay banda; lo enseño cuando la lista ya esté pintada.
  let tickPendiente = mensaje?.tick ? mensaje : null;
  let enPantalla = false;
  let cargado = false;
  // Lo guardo en una constante para poder quitarlo al cambiar de vista.
  // Si llega como { texto, tipo: 'aviso' } (tupper guardado sin aviso), va en amarillo y sin ✓.
  const avisoMensaje =
    mensaje &&
    !tickPendiente &&
    (typeof mensaje === 'string'
      ? crearAviso({ tipo: 'exito', mensaje: `✓ ${mensaje}` })
      : crearAviso({ tipo: mensaje.tipo, mensaje: mensaje.texto }));
  // Lo que viene en la URL lo valido: lo que no existe, no cuenta (DISENO_UI §5.2).
  /** @type {'todo' | 'pronto'} */
  let filtro = consulta.get('filtro') === 'pronto' ? 'pronto' : 'todo';
  let ubicaciones = leerUbicaciones(consulta);
  let categorias = leerCategorias(consulta);
  // Lo escrito en el buscador (D-79), tal cual; para comparar uso normalizar().
  let buscar = (consulta.get('buscar') ?? '').slice(0, 80);
  recordarVistaInventario(ubicaciones, filtro, categorias);

  /** Todo el inventario de la casa, tal como llegó. Al cambiar de vista no lo vuelvo a pedir. */
  let datos = null;
  const zona = el('div', { class: 'inventario__zona' });
  const botonNuevo = el('a', { class: 'boton boton--primario' }, conMarca('+ Producto'));
  const botonTupper = el('a', { class: 'boton boton--secundario' }, conMarca('+ Tupper'));
  // Las cuentas de los chips ("· 12"): las relleno al pintar.
  const cuentaTodo = el('span', { class: 'chip__cuenta' });
  const cuentaPronto = el('span', { class: 'chip__cuenta' });
  // Dos grupos en el mismo menú (D-65): la ubicación (solo en "Todo") y la categoría.
  const menuFiltro = crearMenuFiltro({
    leyenda: 'Filtrar',
    grupos: [
      {
        clave: 'ubicacion',
        leyenda: 'Ubicación',
        opciones: UBICACIONES.map((valor) => ({ valor, etiqueta: ETIQUETAS_UBICACION[valor] })),
        elegidas: ubicaciones,
      },
      {
        clave: 'categoria',
        leyenda: 'Categoría',
        dosColumnas: true,
        opciones: CATEGORIAS_PRODUCTO.map((valor) => ({ valor, etiqueta: ETIQUETAS_CATEGORIA[valor] })),
        elegidas: categorias,
      },
    ],
    alCambiar: (clave, elegidas) => {
      if (clave === 'ubicacion') ubicaciones = elegidas;
      else categorias = elegidas;
      cambiarVista();
    },
  });
  // Debajo de los chips, lo que está filtrado ("Nevera ✗"), para quitarlo de un toque.
  const elegidas = el('div', { class: 'inventario__elegidas' });

  // El buscador (D-79): la lupa lo abre y lo cierra (patrón "disclosure",
  // como el menú del filtro) y el campo filtra al escribir.
  const campoBuscar = crearCampo({
    etiqueta: 'Buscar en el inventario',
    nombre: 'buscar',
    valor: buscar,
    atributos: {
      type: 'search',
      enterkeyhint: 'search',
      autocomplete: 'off',
      maxlength: 80,
      oninput: (evento) => {
        buscar = evento.target.value;
        cambiarVista();
      },
      // Escape lo cierra; Intro solo esconde el teclado (ya está filtrado).
      onkeydown: (evento) => {
        if (evento.key === 'Escape') cerrarBuscador();
        else if (evento.key === 'Enter') evento.target.blur();
      },
    },
  });
  const cajaBuscar = el(
    'div',
    { class: 'inventario__buscar', id: 'inventario-buscar', hidden: !buscar },
    campoBuscar,
    el(
      'button',
      { class: 'boton-icono', type: 'button', 'aria-label': 'Cerrar la búsqueda', title: 'Cerrar la búsqueda', onclick: cerrarBuscador },
      crearIcono('cerrar')
    )
  );
  const lupa = el(
    'button',
    {
      class: 'boton-icono inventario__lupa',
      type: 'button',
      'aria-label': 'Buscar',
      title: 'Buscar',
      'aria-expanded': String(Boolean(buscar)),
      'aria-controls': 'inventario-buscar',
      onclick: () => (cajaBuscar.hidden ? abrirBuscador() : cerrarBuscador()),
    },
    crearIcono('buscar')
  );
  // "3 resultados": el lector lo oye mientras escribes (la lista cambia debajo, sin foco).
  const resultados = el('p', { class: 'solo-lector', role: 'status' });

  function abrirBuscador() {
    cajaBuscar.hidden = false;
    lupa.setAttribute('aria-expanded', 'true');
    campoBuscar.querySelector('input').focus();
  }

  /** Cerrar también vacía: lo que no se ve no puede seguir filtrando. */
  function cerrarBuscador() {
    cajaBuscar.hidden = true;
    lupa.setAttribute('aria-expanded', 'false');
    campoBuscar.querySelector('input').value = '';
    if (buscar) {
      buscar = '';
      cambiarVista();
    }
    lupa.focus();
  }
  // Igual que en el router: si recargo mientras carga, la respuesta vieja no
  // pinta encima de la nueva.
  let turno = 0;

  /**
   * Enlace a "Nuevo producto" o "Nuevo tupper": con una sola ubicación en el
   * filtro, ya elegida; si no, el formulario la pregunta.
   * @param {'producto' | 'tupper'} que
   */
  const enlaceNuevo = (que) =>
    filtro === 'todo' && ubicaciones.length === 1 ? `/${que}/nuevo?ubicacion=${ubicaciones[0]}` : `/${que}/nuevo`;

  async function cargar() {
    const miTurno = ++turno;
    zona.replaceChildren(crearCarga('Cargando inventario…'));
    try {
      const inventario = await cargarInventarioCompleto();
      if (miTurno !== turno) return;
      datos = inventario;
      pintar();
    } catch (error) {
      if (miTurno !== turno) return;
      zona.replaceChildren(
        error.codigo === 'SIN_CONEXION'
          ? crearSinConexion(cargar)
          : crearAviso({
              mensaje: mensajeDeError(error, 'No se ha podido cargar el inventario.'),
              accion: el('button', { class: 'boton boton--secundario boton--ajustado', type: 'button', onclick: cargar }, 'Reintentar'),
            })
      );
    }
    // Con la lista pintada (o con el error: el guardado ya ha ido bien
    // aunque ahora falle la carga), ya puede salir el tick.
    if (miTurno === turno) {
      cargado = true;
      intentarTick();
    }
  }

  /** Pinto la vista elegida con lo que ya tengo en `datos`. */
  function pintar() {
    botonNuevo.setAttribute('href', enlaceNuevo('producto'));
    botonTupper.setAttribute('href', enlaceNuevo('tupper'));
    // El filtro de ubicación solo es de "Todo"; el de categoría, de las dos.
    menuFiltro.mostrarGrupo('ubicacion', filtro === 'todo');
    pintarElegidas();
    if (!datos) return;

    const enUbicacion = (cosa) => ubicaciones.length === 0 || ubicaciones.includes(cosa.ubicacion);
    const enCategoria = (producto) => categorias.length === 0 || categorias.includes(producto.categoria);
    // D-79: "lech" encuentra "Leche de avena" y "platano", "Plátanos".
    const termino = normalizar(buscar);
    const seLlamaAsi = (cosa) => !termino || normalizar(cosa.nombre).includes(termino);
    // Un tupper no tiene categoría: con alguna elegida, no sale.
    const tuppersVisibles = categorias.length === 0 ? datos.tuppers.filter(seLlamaAsi) : [];
    const productosBuscados = datos.productos.filter(seLlamaAsi);
    const productos = productosBuscados.filter((producto) => enUbicacion(producto) && enCategoria(producto)).sort(porAlta);
    const tuppers = tuppersVisibles.filter(enUbicacion).sort(porAlta);
    // "Usar pronto" es de toda la casa (sin ubicación), pero sí con categoría.
    const pronto = usarPronto(productosBuscados.filter(enCategoria), tuppersVisibles);
    ponerCuenta(cuentaTodo, productos.length + tuppers.length);
    ponerCuenta(cuentaPronto, pronto.length);
    const cuantos = filtro === 'pronto' ? pronto.length : productos.length + tuppers.length;
    resultados.textContent = termino ? (cuantos === 1 ? '1 resultado' : `${cuantos} resultados`) : '';
    let lista;
    if (termino && cuantos === 0) lista = crearSinResultados();
    else lista = filtro === 'pronto' ? crearVistaPronto(pronto) : crearVistaTodo(productos, tuppers);
    // La tarjeta "Cocina con lo que tengo" ya no va aquí: es el botón grande de Inicio (D-62).
    zona.replaceChildren(lista);
  }

  /**
   * "Nevera ✗ Carne ✗": un botón por cada cosa filtrada, que la quita. Las
   * ubicaciones solo en "Todo"; las categorías, siempre (D-65).
   */
  function pintarElegidas() {
    const deUbicacion = filtro === 'todo' ? ubicaciones : [];
    elegidas.hidden = deUbicacion.length === 0 && categorias.length === 0;
    elegidas.replaceChildren(
      ...deUbicacion.map((ubicacion) =>
        crearQuitar(ETIQUETAS_UBICACION[ubicacion], () => {
          ubicaciones = ubicaciones.filter((otra) => otra !== ubicacion);
          menuFiltro.ponerElegidas('ubicacion', ubicaciones);
        })
      ),
      ...categorias.map((categoria) =>
        crearQuitar(ETIQUETAS_CATEGORIA[categoria], () => {
          categorias = categorias.filter((otra) => otra !== categoria);
          menuFiltro.ponerElegidas('categoria', categorias);
        })
      )
    );
  }

  /**
   * Un chip "Nevera ✗" que quita ese filtro.
   * @param {string} etiqueta
   * @param {() => void} quitar Cambia el filtro (y las casillas del menú).
   */
  function crearQuitar(etiqueta, quitar) {
    return el(
      'button',
      {
        class: 'chip chip--quitar',
        type: 'button',
        'aria-label': `Quitar el filtro ${etiqueta}`,
        onclick: () => {
          quitar();
          cambiarVista();
          // El botón que tenía el foco ya no existe: lo llevo al icono.
          menuFiltro.elemento.querySelector('button').focus();
        },
      },
      etiqueta,
      crearMarca('mal')
    );
  }

  /**
   * " · 12" en un chip. El punto no lo lee el lector ("Usar pronto 3").
   * @param {HTMLElement} cuenta
   * @param {number} numero
   */
  function ponerCuenta(cuenta, numero) {
    cuenta.replaceChildren(' ', el('span', { 'aria-hidden': 'true' }, '·'), ` ${numero}`);
  }

  /**
   * D-58: el tick sale una sola vez y cuando ya ves la lista: con la
   * pantalla puesta (alMostrar, acabada la transición) y la carga terminada.
   */
  function intentarTick() {
    if (!tickPendiente || !enPantalla || !cargado) return;
    mostrarTickGuardado(tickPendiente);
    tickPendiente = null;
  }

  /**
   * "Todo · N": los tuppers arriba y los productos debajo, lo último que ha
   * entrado primero (sin tuppers, la lista sin títulos de sección).
   * @param {any[]} productos
   * @param {any[]} tuppers
   */
  function crearVistaTodo(productos, tuppers) {
    if (productos.length === 0 && tuppers.length === 0) return crearEstadoVacio();
    if (tuppers.length === 0) return crearListaProductos(productos);
    return el(
      'div',
      {},
      crearSeccion('Tuppers', crearListaTuppers(tuppers)),
      crearSeccion('Productos', productos.length > 0 ? crearListaProductos(productos) : crearSinProductos())
    );
  }

  /**
   * "Usar pronto · N": productos y tuppers en una sola lista, lo más urgente
   * primero (usarPronto() ya los ordena por fecha).
   * @param {import('/compartido/cocina.js').CosaPronto[]} cosas
   */
  function crearVistaPronto(cosas) {
    if (cosas.length === 0) {
      return crearVacio({
        titulo: categorias.length > 0 ? `Nada de ${textoCategorias()} caduca pronto` : 'Nada caduca pronto',
        descripcion: 'Lo que caduque en 3 días o menos saldrá aquí.',
      });
    }
    return el(
      'ul',
      { class: 'lista' },
      cosas.map((cosa) => (cosa.tipo === 'producto' ? crearFilaProducto(cosa.producto) : crearFilaTupper(cosa.tupper)))
    );
  }

  /** La búsqueda no encuentra nada en esta vista (D-79). */
  function crearSinResultados() {
    const conFiltros = ubicaciones.length > 0 || categorias.length > 0 || filtro === 'pronto';
    return crearVacio({
      titulo: `Nada se llama «${buscar.trim()}»`,
      descripcion: conFiltros ? 'Prueba con otro nombre, o quita los filtros.' : 'Prueba con otro nombre, o con un trozo más corto.',
      accion: el('button', { class: 'boton boton--secundario boton--ajustado', type: 'button', onclick: cerrarBuscador }, 'Quitar la búsqueda'),
    });
  }

  /** "Carne", "Carne o Pescado" (D-65). */
  function textoCategorias() {
    return new Intl.ListFormat('es', { type: 'disjunction' }).format(categorias.map((categoria) => ETIQUETAS_CATEGORIA[categoria]));
  }

  function crearEstadoVacio() {
    let titulo = 'Inventario vacío';
    if (categorias.length > 0) titulo = `No hay nada de ${textoCategorias()}`;
    else if (ubicaciones.length > 1) titulo = 'No hay nada en estas ubicaciones';
    // "Congelador" es masculino: no vale añadir "vacía" a cualquier ubicación.
    else if (ubicaciones[0] === 'congelador') titulo = 'Congelador vacío';
    else if (ubicaciones.length === 1) titulo = `${ETIQUETAS_UBICACION[ubicaciones[0]]} vacía`;
    return crearVacio({
      titulo,
      descripcion: 'Añade lo que tienes a mano con «+ Producto», o lo que te ha sobrado con «+ Tupper».',
      accion: el('a', { class: 'boton boton--secundario boton--ajustado', href: enlaceNuevo('producto') }, 'Añadir producto'),
    });
  }

  /**
   * Una sección con su título (h2), enlazado con aria-labelledby para que el
   * lector diga "Tuppers, región".
   * @param {string} titulo
   * @param {Node} contenido
   */
  function crearSeccion(titulo, contenido) {
    const id = `titulo-${titulo.toLowerCase()}`;
    return el(
      'section',
      { class: 'seccion', 'aria-labelledby': id },
      el('h2', { class: 'titulo-seccion', id }, titulo),
      contenido
    );
  }

  function crearSinProductos() {
    return el('p', { class: 'tono--tenue' }, 'No hay productos en esta ubicación.');
  }

  /**
   * "Nevera" bajo el nombre, salvo cuando el filtro deja una sola ubicación
   * (entonces ya sé dónde está todo).
   * @param {string} deDonde
   */
  function lugar(deDonde) {
    return filtro === 'todo' && ubicaciones.length === 1 ? undefined : ETIQUETAS_UBICACION[deDonde];
  }

  function crearFilaTupper(tupper) {
    const aviso = avisoCaducidad(tupper.fechaLimite);
    return crearFila({
      href: `/tupper/${tupper.id}`,
      dibujo: crearDibujo('tupper'),
      titulo: tupper.nombre,
      lugar: lugar(tupper.ubicacion),
      subtitulo: aviso.texto,
      tono: aviso.tono,
      detalle: 'Tupper',
    });
  }

  function crearFilaProducto(producto) {
    const aviso = producto.fechaCaducidad ? avisoCaducidad(producto.fechaCaducidad) : null;
    return crearFila({
      href: `/producto/${producto.id}`,
      dibujo: crearDibujo(producto.categoria),
      titulo: producto.nombre,
      lugar: lugar(producto.ubicacion),
      subtitulo: aviso?.texto,
      tono: aviso?.tono,
      detalle: formatearCantidad(producto.cantidad, producto.unidad),
    });
  }

  function crearListaTuppers(tuppers) {
    return el('ul', { class: 'lista' }, tuppers.map(crearFilaTupper));
  }

  function crearListaProductos(productos) {
    return el('ul', { class: 'lista' }, productos.map(crearFilaProducto));
  }

  // Cambiar de vista o de filtro NO repinta la pantalla entera ni vuelve a
  // pedir el inventario: cambio la URL sin añadir historial y pinto otra vez
  // la lista con lo que ya tengo. Así el foco se queda donde estaba.
  function cambiarVista() {
    // El mensaje ("«Leche» borrado…") era de la vista anterior: lo quito.
    if (avisoMensaje) avisoMensaje.remove();
    recordarVistaInventario(ubicaciones, filtro, categorias);
    history.replaceState(history.state, '', urlInventario(ubicaciones, filtro, categorias, buscar));
    pintar();
  }

  pintar();
  cargar();

  return {
    titulo: 'Inventario',
    contenido: el(
      'div',
      { class: 'inventario' },
      avisoMensaje,
      el(
        'div',
        { class: 'inventario__filtros' },
        crearSelector({
          leyenda: 'Qué enseñar',
          nombre: 'vista',
          leyendaVisible: false,
          opciones: [
            { valor: 'todo', etiqueta: el('span', {}, 'Todo', cuentaTodo) },
            { valor: 'pronto', etiqueta: el('span', {}, 'Usar pronto', cuentaPronto) },
          ],
          seleccionado: filtro,
          alCambiar: (valor) => {
            filtro = valor;
            cambiarVista();
          },
        }),
        lupa,
        menuFiltro.elemento
      ),
      cajaBuscar,
      elegidas,
      resultados,
      zona
    ),
    pie: [botonTupper, botonNuevo],
    alMostrar: () => {
      enPantalla = true;
      intentarTick();
    },
  };
}
