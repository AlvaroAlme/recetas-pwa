/**
 * @file Pantalla Inicio (P-32, D-62): la portada "Hoy". En vez de abrir la
 * app con la lista entera del inventario, abro con lo de hoy, en cuatro
 * bloques y en este orden:
 * - Hoy comes: la comida y la cena del cuadrante, con lo que me falta.
 * - Desde la fase 19 (D-66), la tarjeta "Productos de temporada".
 * - Usar pronto: las 3 cosas más urgentes (y "Ver las N" si hay más).
 * - Inventario: cuántas cosas hay en cada ubicación, con su enlace filtrado.
 * - Lista de la compra: cuántas cosas quedan por comprar.
 *
 * Pido las tres cosas a la vez (inventario, plan de hoy y lista). Si una
 * falla, solo su bloque dice "No se ha podido cargar"; los demás se ven.
 *
 * Si algo caduca pronto, abajo flota el botón grande "Cocina con lo que
 * caduca · N" (antes, la tarjeta del final del Inventario, D-61).
 */
import { ingredientesQueFaltan, productosDelPlato, usarPronto } from '/compartido/cocina.js';
import { TIPOS_COMIDA, UBICACIONES } from '/compartido/constantes.js';
import { hoyIso } from '/compartido/fechas.js';
import { avisoCaducidad, formatearCantidad } from '/compartido/formato.js';
import { ETIQUETAS_TIPO, MESES, nombrePlato, textoDiaLargo } from '/compartido/plan.js';
import { momentoDe } from '/compartido/temporada.js';
import { ETIQUETAS_UBICACION } from '/compartido/ubicaciones.js';
import { api } from '../api.js';
import { crearDibujo } from '../componentes/dibujos.js';
import { crearIcono } from '../componentes/iconos.js';
import { crearTarjetaFoto } from '../componentes/tarjetaFoto.js';
import { crearAviso, crearCarga, crearFila } from '../componentes/ui/index.js';
import { el } from '../dom.js';
import { navegar, ponerTitulo, tomarMensaje } from '../router.js';
import { urlInventario } from '../vistaInventario.js';
import { usuarioActual, usuarioSabido } from '../yo.js';
import { cargarInventarioCompleto } from './receta.js';

/** Cuántas cosas de "Usar pronto" enseño en Inicio; el resto, con "Ver las N". */
const MAX_PRONTO_INICIO = 3;

/** Nombres que van en la pregunta del botón grande (D-61). */
const MAX_NOMBRES_PREGUNTA = 5;

/** "tomate, cebolla y ajo": une una lista como se dice en español. */
const listaEnEspanol = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

/**
 * "Hola, Ana": con el nombre de pila (el primero), que la cabecera es corta.
 * @param {{ nombre: string } | null} usuario
 */
function saludo(usuario) {
  const nombre = usuario?.nombre.trim().split(/\s+/)[0];
  return nombre ? `Hola, ${nombre}` : 'Hola';
}

/**
 * La pregunta que dejo escrita en el Ayudante: "Tengo que gastar pronto:
 * espinacas, tomates cherry y pechuga de pollo. ¿Qué puedo cocinar?". Sin
 * repetir nombres y con los 5 primeros como mucho (ya vienen por urgencia).
 * @param {import('/compartido/cocina.js').CosaPronto[]} pronto
 * @returns {string}
 */
function preguntaCocinar(pronto) {
  const nombres = pronto.map((cosa) => (cosa.tipo === 'producto' ? cosa.producto.nombre : cosa.tupper.nombre).toLocaleLowerCase('es'));
  const sinRepetir = [...new Set(nombres)].slice(0, MAX_NOMBRES_PREGUNTA);
  return `Tengo que gastar pronto: ${listaEnEspanol.format(sinRepetir)}. ¿Qué puedo cocinar?`;
}

/**
 * "1 cosa" / "5 cosas".
 * @param {number} cuantas
 */
const cosas = (cuantas) => (cuantas === 1 ? '1 cosa' : `${cuantas} cosas`);

/** @returns {import('../router.js').Vista} */
export function pantallaInicio() {
  // "Ya vives en «Casa de Ana»." si vengo de unirme a una casa.
  const mensaje = tomarMensaje();
  const hoy = hoyIso();
  const zona = el('div', { class: 'inicio__zona' });
  // El sitio del botón grande en el pie: vacío (y el pie oculto) si nada caduca pronto.
  const ranuraCocinar = el('div', { class: 'pie__ranura' });

  const vista = {
    titulo: 'Inicio',
    tituloVisible: saludo(usuarioSabido()),
    contenido: el(
      'div',
      { class: 'inicio' },
      el('p', { class: 'inicio__fecha tono--tenue' }, textoDiaLargo(hoy)),
      typeof mensaje === 'string' ? crearAviso({ tipo: 'exito', mensaje: `✓ ${mensaje}` }) : null,
      zona
    ),
    pie: [ranuraCocinar],
  };

  // Si aún no sé quién soy (recién abierta la app), saludo al saberlo. Solo
  // si sigo en Inicio: si ya me he ido, no toco la cabecera de otra pantalla.
  if (!usuarioSabido()) {
    usuarioActual()
      .then((usuario) => {
        if (vista.contenido.isConnected) ponerTitulo(vista.titulo, saludo(usuario));
        vista.tituloVisible = saludo(usuario);
      })
      .catch(() => {});
  }

  async function cargar() {
    zona.replaceChildren(crearCarga('Preparando el día…'));
    // allSettled y no all: si falla la lista, el plan y el inventario se ven igual.
    const [inventario, plan, lista] = await Promise.allSettled([
      cargarInventarioCompleto(),
      api.get(`/plan/${hoy}`),
      api.get('/lista'),
    ]);
    const datosInventario = inventario.status === 'fulfilled' ? inventario.value : null;
    const pronto = datosInventario ? usarPronto(datosInventario.productos, datosInventario.tuppers) : [];
    ranuraCocinar.replaceChildren(...(pronto.length > 0 ? [crearBotonCocinar(pronto)] : []));
    zona.replaceChildren(
      crearHoyComes(plan.status === 'fulfilled' ? plan.value.huecos : null, datosInventario),
      crearTemporada(),
      crearUsarPronto(datosInventario),
      crearInventario(datosInventario),
      crearLista(lista.status === 'fulfilled' ? lista.value.lineas : null)
    );
  }

  /**
   * Un bloque: su título (h2) y lo de dentro. aria-labelledby, para que el
   * lector diga "Hoy comes, región".
   * @param {string} clave Para el id del título.
   * @param {string} titulo
   * @param {Node[]} contenido
   * @param {Node} [accion] A la derecha del título (el "+" del Inventario).
   */
  function crearBloque(clave, titulo, contenido, accion) {
    const id = `inicio-${clave}`;
    return el(
      'section',
      { class: 'seccion inicio__bloque', 'aria-labelledby': id },
      el('div', { class: 'inicio__cabecera' }, el('h2', { class: 'titulo-seccion', id }, titulo), accion),
      ...contenido
    );
  }

  /** "No se ha podido cargar" con "Reintentar" (vuelve a pedirlo todo). */
  function crearFallo() {
    return crearAviso({
      mensaje: 'No se ha podido cargar.',
      accion: el('button', { class: 'boton boton--secundario boton--ajustado', type: 'button', onclick: cargar }, 'Reintentar'),
    });
  }

  /**
   * Hoy comes: una fila por la comida y otra por la cena. Si no sé qué hay
   * en casa (falló el inventario), enseño el plato sin "lo que falta".
   * @param {any[] | null} huecos
   * @param {{ productos: any[], tuppers: any[] } | null} inventario
   */
  function crearHoyComes(huecos, inventario) {
    if (!huecos) return crearBloque('hoy', 'Hoy comes', [crearFallo()]);
    const filas = TIPOS_COMIDA.map((tipo) => {
      const hueco = huecos.find((otro) => otro.tipo === tipo) ?? null;
      const plato = nombrePlato(hueco);
      // Vacío: "Elegir" lleva a Planificar hueco (P-14).
      if (!plato) {
        return crearFila({
          href: `/plan/${hoy}/${tipo}`,
          titulo: ETIQUETAS_TIPO[tipo],
          subtitulo: 'Sin planificar',
          tono: null,
          detalle: 'Elegir',
        });
      }
      return crearFila({
        href: `/plan/${hoy}`,
        titulo: `${ETIQUETAS_TIPO[tipo]} · ${plato}`,
        ...queFalta(hueco, inventario),
      });
    });
    return crearBloque('hoy', 'Hoy comes', [el('ul', { class: 'lista' }, filas)]);
  }

  /**
   * Lo que va bajo el plato: "Tienes todo", "Te falta: tomate y cebolla", lo
   * que hay en casa para un plato escrito a mano, o la nota de "Fuera de casa".
   * @param {any} hueco
   * @param {{ productos: any[], tuppers: any[] } | null} inventario
   * @returns {{ subtitulo?: string, tono?: string | null }}
   */
  function queFalta(hueco, inventario) {
    if (hueco.fueraDeCasa) return hueco.texto ? { subtitulo: hueco.texto, tono: null } : {};
    if (!inventario) return {};
    const { productos, tuppers } = inventario;
    if (hueco.receta) {
      const faltan = ingredientesQueFaltan(hueco.receta.ingredientes, productos, tuppers);
      // En una fila, el tono "tenue" es la etiqueta verde de "todo bien".
      if (faltan.length === 0) return { subtitulo: 'Tienes todo', tono: 'tenue' };
      const nombres = faltan.map((ingrediente) => ingrediente.nombre.toLocaleLowerCase('es'));
      return { subtitulo: `Te falta: ${listaEnEspanol.format(nombres)}`, tono: 'aviso' };
    }
    // Escrito a mano: no tiene ingredientes; digo lo que hay en casa para él (como P-15).
    const encontrados = productosDelPlato(hueco.texto, productos);
    if (encontrados.length === 0) return { subtitulo: 'No hay nada en casa para este plato', tono: 'aviso' };
    // Sin repetir: dos paquetes de "Pechuga de pollo" se dicen una vez.
    const nombres = new Set(encontrados.map((producto) => producto.nombre.toLocaleLowerCase('es')));
    return { subtitulo: `En casa: ${listaEnEspanol.format(nombres)}`, tono: null };
  }

  /**
   * La tarjeta "Productos de temporada" (fase 19, D-66): la foto del momento
   * (la fiesta si está cerca; si no, la estación) y, debajo, "Navidad y
   * Reyes · diciembre". Lleva a Temporada (P-33). No pide nada a la API.
   */
  function crearTemporada() {
    const momento = momentoDe(hoy);
    return el(
      'div',
      { class: 'inicio__bloque inicio__temporada' },
      crearTarjetaFoto({
        href: '/temporada',
        clave: momento.clave,
        titulo: 'Productos de temporada',
        subtitulo: `${momento.nombre} · ${MESES[Number(hoy.slice(5, 7)) - 1]}`,
      })
    );
  }

  /**
   * Usar pronto: las 3 más urgentes (usarPronto() ya las ordena) y "Ver las
   * N" si hay más, que abre el Inventario en "Usar pronto".
   * @param {{ productos: any[], tuppers: any[] } | null} inventario
   */
  function crearUsarPronto(inventario) {
    if (!inventario) return crearBloque('pronto', 'Usar pronto', [crearFallo()]);
    const pronto = usarPronto(inventario.productos, inventario.tuppers);
    if (pronto.length === 0) {
      return crearBloque('pronto', 'Usar pronto', [el('p', { class: 'tono--tenue' }, 'Nada caduca pronto.')]);
    }
    const filas = pronto.slice(0, MAX_PRONTO_INICIO).map((cosa) => {
      if (cosa.tipo === 'tupper') {
        const aviso = avisoCaducidad(cosa.tupper.fechaLimite);
        return crearFila({
          href: `/tupper/${cosa.tupper.id}`,
          dibujo: crearDibujo('tupper'),
          titulo: cosa.tupper.nombre,
          subtitulo: aviso.texto,
          tono: aviso.tono,
          detalle: 'Tupper',
        });
      }
      const { producto } = cosa;
      const aviso = avisoCaducidad(producto.fechaCaducidad);
      return crearFila({
        href: `/producto/${producto.id}`,
        dibujo: crearDibujo(producto.categoria),
        titulo: producto.nombre,
        subtitulo: aviso.texto,
        tono: aviso.tono,
        detalle: formatearCantidad(producto.cantidad, producto.unidad),
      });
    });
    if (pronto.length > MAX_PRONTO_INICIO) {
      filas.push(crearFilaVerMas(urlInventario([], 'pronto'), `Ver las ${pronto.length}`));
    }
    return crearBloque('pronto', 'Usar pronto', [el('ul', { class: 'lista' }, filas)]);
  }

  /**
   * Inventario, en cifras: una por ubicación (productos y tuppers), que abre
   * el inventario filtrado; "Ver todo el inventario"; y el "+" del título,
   * que abre Nuevo producto.
   * @param {{ productos: any[], tuppers: any[] } | null} inventario
   */
  function crearInventario(inventario) {
    const anadir = el(
      'a',
      { class: 'boton-icono', href: '/producto/nuevo', 'aria-label': 'Añadir producto', title: 'Añadir producto' },
      crearIcono('mas')
    );
    if (!inventario) return crearBloque('inventario', 'Inventario', [crearFallo()], anadir);
    const todo = [...inventario.productos, ...inventario.tuppers];
    const cifras = el(
      'ul',
      { class: 'inicio__cifras' },
      UBICACIONES.map((ubicacion) => {
        const cuantas = todo.filter((cosa) => cosa.ubicacion === ubicacion).length;
        const nombre = ETIQUETAS_UBICACION[ubicacion];
        return el(
          'li',
          {},
          el(
            'a',
            // El lector oye "Nevera, 12 cosas" (y no "12 Nevera").
            { class: 'inicio__cifra', href: urlInventario([ubicacion], 'todo'), 'aria-label': `${nombre}, ${cosas(cuantas)}` },
            el('span', { class: 'inicio__numero' }, String(cuantas)),
            el('span', { class: 'inicio__ubicacion' }, nombre)
          )
        );
      })
    );
    const verTodo = el('ul', { class: 'lista' }, crearFilaVerMas(urlInventario([], 'todo'), 'Ver todo el inventario'));
    return crearBloque('inventario', 'Inventario', [cifras, verTodo], anadir);
  }

  /**
   * Lista de la compra: "5 cosas por comprar" (las líneas sin tachar).
   * @param {any[] | null} lineas
   */
  function crearLista(lineas) {
    if (!lineas) return crearBloque('lista', 'Lista de la compra', [crearFallo()]);
    const pendientes = lineas.filter((linea) => linea.compradaEn === null).length;
    const texto = pendientes === 0 ? 'No falta nada' : `${cosas(pendientes)} por comprar`;
    return crearBloque('lista', 'Lista de la compra', [el('ul', { class: 'lista' }, crearFilaVerMas('/lista', texto))]);
  }

  /**
   * El botón grande "Cocina con lo que caduca · 3". Abre el Ayudante con la
   * pregunta escrita, pero NO la envía: gastar un mensaje de la cuota lo
   * decide la persona (D-61).
   * @param {import('/compartido/cocina.js').CosaPronto[]} pronto
   */
  function crearBotonCocinar(pronto) {
    return el(
      'a',
      {
        class: 'boton boton--primario boton--cocinar',
        href: '/ayudante',
        // El lector oye "Cocina con lo que caduca, 3 cosas" (empieza por lo
        // que se ve, como pide WCAG 2.5.3).
        'aria-label': `Cocina con lo que caduca, ${cosas(pronto.length)}`,
        // Lo hago yo (y no el router) para pasarle la pregunta. El router
        // ve defaultPrevented y no hace nada.
        onclick: (evento) => {
          evento.preventDefault();
          navegar('/ayudante', { mensaje: { pregunta: preguntaCocinar(pronto) } });
        },
      },
      'Cocina con lo que caduca',
      // Sin espacio delante: el botón ya separa sus trozos (gap).
      el('span', { 'aria-hidden': 'true' }, `· ${pronto.length}`)
    );
  }

  cargar();
  return vista;
}

/**
 * Una fila que solo lleva a otra pantalla: el texto y la flecha.
 * @param {string} href
 * @param {string} texto
 * @returns {HTMLLIElement}
 */
function crearFilaVerMas(href, texto) {
  return el('li', {}, el('a', { class: 'fila inicio__ver', href }, el('span', { class: 'fila__titulo' }, texto), crearIcono('adelante')));
}
