/**
 * @file Pantalla Nuevo / editar producto (P-05).
 * /producto/nuevo?ubicacion=… da de alta (uno o varios de golpe, D-69);
 * /producto/7 carga el 7 y lo edita. Al editar, también se mueve y se borra.
 */
import { MAX_PRODUCTOS_TICKET, UBICACIONES } from '/compartido/constantes.js';
import { isoATexto } from '/compartido/fechas.js';
import { formatearCantidad } from '/compartido/formato.js';
import { ETIQUETAS_UBICACION } from '/compartido/ubicaciones.js';
import { api, mensajeDeError } from '../api.js';
import { crearDibujo } from '../componentes/dibujos.js';
import { crearFormularioProducto } from '../componentes/formularioProducto.js';
import { crearIcono } from '../componentes/iconos.js';
import { confirmar, conMarca, crearAviso, crearCarga, crearMarca, crearSinConexion, crearVacio, ponerCargando } from '../componentes/ui/index.js';
import { el } from '../dom.js';
import { entrar, sinMovimiento } from '../movimiento.js';
import { navegar } from '../router.js';
import { urlVuelta } from '../vistaInventario.js';

/**
 * Cómo pide el formulario el historial de nombres: él no llama a la API.
 * @param {string} texto
 */
async function buscarHistorial(texto) {
  const { nombres } = await api.get(`/productos/nombres?q=${encodeURIComponent(texto.trim())}`);
  return nombres;
}

/**
 * @param {{ parametros: Record<string, string>, consulta: URLSearchParams }} entrada
 * @returns {import('../router.js').Vista}
 */
export function pantallaProducto({ parametros, consulta }) {
  // El router ya ha comprobado que el id es un entero positivo.
  return parametros.id ? pantallaEditar(Number(parametros.id)) : pantallaNuevo(consulta);
}

/**
 * Alta de un producto. Desde la fase 22 (D-69), también de varios de golpe:
 * "+ Añadir otro" apila el producto en la lista "Para añadir" (encima del
 * formulario) y lo deja listo para el siguiente; el botón del pie los guarda
 * todos de una vez con POST /api/productos/lote, como el ticket.
 * @param {URLSearchParams} consulta
 * @returns {import('../router.js').Vista}
 */
function pantallaNuevo(consulta) {
  // La pestaña desde la que se pulsó "+ Producto". Viene de la URL: la valido.
  const pedida = consulta.get('ubicacion');
  /** @type {import('/compartido/validacion.js').DatosProducto[]} Los apilados, en orden. */
  const pila = [];
  // Una clave por visita (P-06): si se corta al guardar y se repite, no se duplica nada.
  const clave = crypto.randomUUID();

  const { formulario, boton, validar, vaciar, cargar, estaVacio } = crearFormularioProducto({
    ubicacionSugerida: UBICACIONES.includes(pedida) ? pedida : undefined,
    textoBoton: 'Añadir al inventario',
    buscarHistorial,
    // Con algo apilado, "Añadir" sin nada escrito guarda solo lo apilado.
    permitirVacio: () => pila.length > 0,
    alGuardar: async (datos) => {
      if (pila.length === 0) {
        await api.post('/productos', datos);
        // Reemplazar: así "Atrás" desde el inventario no vuelve al formulario ya guardado.
        navegar(urlVuelta(datos.ubicacion, datos.categoria), {
          reemplazar: true,
          mensaje: { tick: true, texto: `«${datos.nombre}» añadido al inventario.` },
        });
        return;
      }
      // Los apilados y, si hay algo escrito (ya validado), también ese.
      const productos = [...pila, ...(datos ? [datos] : [])];
      const { creados } = await api.post('/productos/lote', { clave, productos });
      // Ya están guardados: vacío la pila para que el aviso de salir no salte.
      pila.length = 0;
      const cuantos = creados === 1 ? '1 producto' : `${creados} productos`;
      // Si todos van al mismo sitio, vuelvo a esa ubicación; si no, a todo el inventario.
      const ubicaciones = new Set(productos.map((producto) => producto.ubicacion));
      navegar(ubicaciones.size === 1 ? urlVuelta(productos[0].ubicacion) : '/inventario', {
        reemplazar: true,
        mensaje: { tick: true, texto: `Se han añadido ${cuantos} al inventario.`, detalle: cuantos },
      });
    },
  });

  // "Para añadir (N)": la lista de los apilados. No se ve mientras está vacía.
  const tituloPila = el('h2', { class: 'titulo-seccion', id: 'titulo-pila' });
  const listaPila = el('ul', { class: 'lista' });
  const seccionPila = el('section', { class: 'seccion producto__pila', 'aria-labelledby': 'titulo-pila', hidden: true }, tituloPila, listaPila);
  // Lo que oye el lector al apilar o quitar ("Leche apilada. 2 productos para añadir.").
  const estado = el('p', { class: 'solo-lector', role: 'status' });

  const botonOtro = el('button', { class: 'boton boton--secundario producto__otro', type: 'button', onclick: apilar }, conMarca('+ Añadir otro'));

  /** "1 producto" / "3 productos". */
  const productos = (n) => (n === 1 ? '1 producto' : `${n} productos`);

  /** El texto del botón del pie: "Añadir al inventario" o "Añadir 3 al inventario". */
  function actualizarBoton() {
    if (boton.disabled) return; // guardando: dice "Guardando…"
    const total = pila.length + (estaVacio() ? 0 : 1);
    boton.textContent = pila.length === 0 ? 'Añadir al inventario' : `Añadir ${total} al inventario`;
  }

  /** Pinto la lista de apilados. nueva: la fila que acaba de entrar (se anima). */
  function pintarPila(nueva = null) {
    seccionPila.hidden = pila.length === 0;
    tituloPila.textContent = `Para añadir (${pila.length})`;
    listaPila.replaceChildren(
      ...pila.map((datos) => {
        const fila = crearFilaPila(datos);
        if (datos === nueva) entrar(fila);
        return fila;
      })
    );
    actualizarBoton();
  }

  /**
   * Una fila de la pila: su dibujo, "Leche · 2 l · Nevera", su caducidad si
   * la tiene, ✎ (vuelve al formulario) y ✕ (la quita).
   * @param {import('/compartido/validacion.js').DatosProducto} datos
   */
  function crearFilaPila(datos) {
    const editar = el(
      'button',
      { class: 'boton-icono', type: 'button', 'aria-label': `Editar «${datos.nombre}»`, title: 'Editar', onclick: () => editarApilado(datos) },
      crearIcono('editar')
    );
    const quitar = el(
      'button',
      { class: 'boton-icono', type: 'button', 'aria-label': `Quitar «${datos.nombre}»`, title: 'Quitar', onclick: () => quitarApilado(datos) },
      crearMarca('mal')
    );
    return el(
      'li',
      { class: 'fila producto__apilado' },
      crearDibujo(datos.categoria),
      el(
        'span',
        { class: 'fila__textos' },
        el('span', { class: 'fila__titulo' }, `${datos.nombre} · ${formatearCantidad(datos.cantidad, datos.unidad)} · ${ETIQUETAS_UBICACION[datos.ubicacion]}`),
        datos.fechaCaducidad && el('span', { class: 'fila__subtitulo fila__subtitulo--texto' }, `Caduca el ${isoATexto(datos.fechaCaducidad)}`)
      ),
      editar,
      quitar
    );
  }

  /** "+ Añadir otro": si lo escrito vale, lo apilo y dejo el formulario listo para el siguiente. */
  function apilar() {
    avisoOtro.replaceChildren();
    const datos = validar();
    if (!datos) return; // los errores ya salen en sus campos, con el foco en el primero
    if (pila.length + 1 >= MAX_PRODUCTOS_TICKET) {
      estado.textContent = '';
      ponerErrorEnOtro(`Como mucho ${MAX_PRODUCTOS_TICKET} de una vez: añade estos y sigue después.`);
      return;
    }
    pila.push(datos);
    pintarPila(datos);
    vaciar();
    actualizarBoton();
    estado.textContent = `«${datos.nombre}» apilado. ${productos(pila.length)} para añadir.`;
    formulario.querySelector('input[name="nombre"]').focus();
  }

  /**
   * Un aviso junto a "+ Añadir otro" (el límite del lote). La const va aquí
   * pero apilar() la usa al pulsar, cuando esta línea ya se ha ejecutado.
   */
  const avisoOtro = el('div', { 'aria-live': 'polite' });
  /** @param {string} mensaje */
  function ponerErrorEnOtro(mensaje) {
    avisoOtro.replaceChildren(crearAviso({ tipo: 'aviso', mensaje }));
  }

  /**
   * ✎: el apilado sale de la lista y vuelve al formulario. Si en el
   * formulario había algo a medias, se descartaría: lo pregunto antes.
   * @param {import('/compartido/validacion.js').DatosProducto} datos
   */
  async function editarApilado(datos) {
    if (!estaVacio()) {
      const seguro = await confirmar({
        titulo: 'Tienes otro producto a medias',
        texto: 'Lo que hay escrito en el formulario se descartará. Para no perderlo, apílalo antes con «+ Añadir otro».',
        textoConfirmar: 'Descartar y editar',
        peligroso: true,
      });
      if (!seguro) return;
    }
    pila.splice(pila.indexOf(datos), 1);
    pintarPila();
    cargar(datos);
    actualizarBoton();
    const campoNombre = formulario.querySelector('input[name="nombre"]');
    campoNombre.focus();
    campoNombre.scrollIntoView({ block: 'center', behavior: sinMovimiento() ? 'auto' : 'smooth' });
  }

  /**
   * ✕: lo quito de la pila, sin preguntar (se vuelve a escribir en un momento).
   * @param {import('/compartido/validacion.js').DatosProducto} datos
   */
  function quitarApilado(datos) {
    const posicion = pila.indexOf(datos);
    pila.splice(posicion, 1);
    pintarPila();
    estado.textContent = `«${datos.nombre}» quitado. ${pila.length === 0 ? 'No queda nada para añadir.' : `${productos(pila.length)} para añadir.`}`;
    // El foco, al siguiente ✕ (o al anterior); sin ninguno, a "+ Añadir otro".
    const quitarSiguiente = listaPila.querySelectorAll('li')[Math.min(posicion, pila.length - 1)]?.querySelector('button:last-of-type');
    (quitarSiguiente ?? botonOtro).focus();
  }

  // Al escribir o elegir en el formulario, el número del botón puede cambiar.
  formulario.addEventListener('input', actualizarBoton);
  formulario.addEventListener('change', actualizarBoton);

  // Al recargar o cerrar con algo apilado, el aviso del propio navegador.
  const alCerrar = (evento) => {
    if (pila.length > 0) evento.preventDefault();
  };
  addEventListener('beforeunload', alCerrar);

  // "Escanear ticket" (P-05): antes era un botón en la cabecera del
  // inventario; aquí está donde se piensa en añadir productos. Si has hecho
  // la compra, añades todo de una vez en vez de uno a uno.
  const ticket = el(
    'div',
    { class: 'producto__ticket' },
    el('p', { class: 'tono--tenue' }, '¿Vienes de la compra? Añade todo de una vez:'),
    el('a', { class: 'boton boton--secundario', href: '/ticket' }, 'Escanear ticket')
  );
  return {
    titulo: 'Nuevo producto',
    contenido: el('div', {}, ticket, seccionPila, formulario, avisoOtro, botonOtro, estado),
    pie: [boton],
    atras: '/inventario',
    // Con algo apilado, antes de irme pregunto (D-69). Si no, me voy sin más.
    antesDeSalir: async () =>
      pila.length === 0 ||
      confirmar({
        titulo: 'Productos sin añadir',
        texto: `Tienes ${productos(pila.length)} sin añadir. ¿Salir sin guardarlos?`,
        textoConfirmar: 'Salir',
        peligroso: true,
      }),
    alSalir: () => removeEventListener('beforeunload', alCerrar),
  };
}

/**
 * Edición de un producto. Devuelvo la vista enseguida, con "Cargando…", y
 * la relleno cuando llega el producto (como el Inventario).
 * @param {number} id
 * @returns {import('../router.js').Vista}
 */
function pantallaEditar(id) {
  const zona = el('div');
  // El botón "Guardar cambios" no existe hasta tener el producto: le guardo
  // el sitio en el pie. Mientras está vacío, el pie no se ve (CSS :has).
  const ranuraBoton = el('div', { class: 'pie__ranura' });

  async function cargar() {
    zona.replaceChildren(crearCarga('Cargando…'));
    let producto;
    try {
      ({ producto } = await api.get(`/productos/${id}`));
    } catch (error) {
      zona.replaceChildren(error.codigo === 'NO_EXISTE' ? crearNoExiste() : crearError(error));
      return;
    }
    // Un producto agotado ya no está en el inventario: para el usuario, no existe.
    if (producto.agotado) {
      zona.replaceChildren(crearNoExiste());
      return;
    }

    const { formulario, boton } = crearFormularioProducto({
      inicial: producto,
      textoBoton: 'Guardar cambios',
      buscarHistorial,
      alGuardar: async (datos) => {
        await api.put(`/productos/${id}`, datos);
        navegar(urlVuelta(datos.ubicacion, datos.categoria), { reemplazar: true, mensaje: { tick: true, texto: 'Cambios guardados.' } });
      },
    });
    zona.replaceChildren(formulario, ...crearAcciones(producto));
    ranuraBoton.replaceChildren(boton);
  }

    /**
   * La parte de abajo al editar: "Mover" a las otras ubicaciones y "Borrar".
   * @param {any} producto El que he cargado.
   * @returns {HTMLElement[]}
   */
  function crearAcciones(producto) {
    const aviso = el('div');
    const destinos = UBICACIONES.filter((destino) => destino !== producto.ubicacion);
    const botonesMover = destinos.map((destino) =>
      el(
        'button',
        {
          class: 'boton boton--secundario',
          type: 'button',
          'data-escribe': true,
          onclick: (evento) => mover(destino, evento.currentTarget),
        },
        `A ${ETIQUETAS_UBICACION[destino]}`
      )
    );
    const botonBorrar = el(
      'button',
      { class: 'boton boton--peligro', type: 'button', 'data-escribe': true, onclick: borrar },
      'Borrar producto'
    );

    async function mover(destino, boton) {
      // Mientras se mueve, no dejo pulsar el otro destino (no moverlo dos veces).
      for (const otro of botonesMover) otro.disabled = true;
      ponerCargando(boton, true, 'Moviendo…');
      try {
        await api.patch(`/productos/${id}`, { ubicacion: destino });
        navegar(urlVuelta(destino, producto.categoria), {
          reemplazar: true,
          mensaje: { tick: true, texto: `«${producto.nombre}» movido a ${ETIQUETAS_UBICACION[destino]}.` },
        });
      } catch (error) {
        ponerCargando(boton, false);
        for (const otro of botonesMover) otro.disabled = false;
        aviso.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, 'No se ha podido mover el producto.') }));
      }
    }

    async function borrar() {
      const seguro = await confirmar({
        titulo: 'Borrar producto',
        texto: `¿Seguro que quieres borrar «${producto.nombre}»?`,
        textoConfirmar: 'Borrar',
        peligroso: true,
      });
      if (!seguro) return;
      ponerCargando(botonBorrar, true, 'Borrando…');
      try {
        await api.borrar(`/productos/${id}`);
        navegar(urlVuelta(producto.ubicacion, producto.categoria), {
          reemplazar: true,
          mensaje: { tick: true, texto: `«${producto.nombre}» borrado del inventario.` },
        });
      } catch (error) {
        ponerCargando(botonBorrar, false);
        aviso.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, 'No se ha podido borrar.') }));
      }
    }

    return [
      aviso,
      el(
        'section',
        { class: 'seccion', 'aria-labelledby': 'titulo-mover' },
        el('h2', { class: 'titulo-seccion', id: 'titulo-mover' }, 'Mover'),
        el('div', { class: 'seccion__acciones' }, botonesMover)
      ),
      botonBorrar,
    ];
  }

  function crearNoExiste() {
    return crearVacio({
      titulo: 'Este producto ya no existe',
      descripcion: 'Puede que se haya borrado o agotado.',
      accion: el('a', { class: 'boton boton--secundario boton--ajustado', href: '/inventario' }, 'Volver al inventario'),
    });
  }

  /** @param {import('../api.js').ErrorApi} error */
  function crearError(error) {
    if (error.codigo === 'SIN_CONEXION') return crearSinConexion(cargar);
    return crearAviso({
      mensaje: mensajeDeError(error, 'No se ha podido cargar el producto.'),
      accion: el('button', { class: 'boton boton--secundario boton--ajustado', type: 'button', onclick: cargar }, 'Reintentar'),
    });
  }

  cargar();
  return { titulo: 'Editar producto', contenido: zona, pie: [ranuraBoton], atras: '/inventario' };
}