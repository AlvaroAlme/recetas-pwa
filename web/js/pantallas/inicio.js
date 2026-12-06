/**
 * @file Pantalla Inicio (P-32, D-62): la portada "Hoy". En vez de abrir la
 * app con la lista entera del inventario, abro con lo de hoy, en cuatro
 * bloques y en este orden:
 * - Hoy comes: la comida y la cena del cuadrante, con lo que me falta.
 *   Desde la fase 23 (D-70), una tarjeta por día, de hoy a 6 días después,
 *   que se pasan deslizando o con las flechas.
 * - Desde la fase 19 (D-66), la tarjeta "Productos de temporada".
 * - Usar pronto: las 3 cosas más urgentes (y "Ver las N" si hay más).
 * - Inventario: cuántas cosas hay en cada ubicación, con su enlace filtrado.
 * - Lista de la compra: cuántas cosas quedan por comprar.
 *
 * Pido las tres cosas a la vez (inventario, plan de 7 días y lista). Si una
 * falla, solo su bloque dice "No se ha podido cargar"; los demás se ven.
 *
 * Si algo caduca pronto, abajo flota el botón grande "Cocina con lo que
 * caduca · N" (antes, la tarjeta del final del Inventario, D-61).
 */
import { ingredientesQueFaltan, productosDelPlato, usarPronto } from '/compartido/cocina.js';
import { TIPOS_COMIDA, UBICACIONES } from '/compartido/constantes.js';
import { hoyIso, sumarDias } from '/compartido/fechas.js';
import { avisoCaducidad, formatearCantidad } from '/compartido/formato.js';
import { ETIQUETAS_TIPO, MESES, lunesDe, nombrePlato, textoDia, textoDiaLargo } from '/compartido/plan.js';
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

/** Cuántos días enseña "Hoy comes": hoy y los 6 siguientes (D-68). */
const DIAS_HOY_COMES = 7;

/**
 * El día como se dice arriba de su tarjeta: "Hoy · miércoles 3", "Mañana ·
 * jueves 4" y, desde pasado mañana, "Viernes 5".
 * @param {string} fecha
 * @param {number} indice 0 es hoy.
 */
function etiquetaDia(fecha, indice) {
  const dia = textoDia(fecha);
  if (indice === 0) return `Hoy · ${dia.toLocaleLowerCase('es')}`;
  if (indice === 1) return `Mañana · ${dia.toLocaleLowerCase('es')}`;
  return dia;
}

/**
 * El título del bloque: "Hoy comes", "Mañana comes" o "El viernes comes".
 * @param {string} fecha
 * @param {number} indice
 */
function tituloDia(fecha, indice) {
  if (indice === 0) return 'Hoy comes';
  if (indice === 1) return 'Mañana comes';
  // textoDia() da "Viernes 5": me quedo con el nombre del día.
  return `El ${textoDia(fecha).split(' ')[0].toLocaleLowerCase('es')} comes`;
}

/** Nombres que van en la pregunta del botón grande (D-61). */
const MAX_NOMBRES_PREGUNTA = 5;

/** "tomate, cebolla y ajo": une una lista como se dice en español. */
const listaEnEspanol = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

/**
 * "Hola, Ana" en dos líneas (D-75): "Hola," pequeño arriba y el nombre de
 * pila (el primero) grande debajo. Sin nombre, "Hola" solo.
 * @param {{ nombre: string } | null} usuario
 * @returns {string | HTMLElement[]}
 */
function saludo(usuario) {
  const nombre = usuario?.nombre.trim().split(/\s+/)[0];
  if (!nombre) return 'Hola';
  return [el('span', { class: 'saludo__hola' }, 'Hola,'), el('span', { class: 'saludo__nombre' }, nombre)];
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
      // Los 7 días con sus recetas completas, de una vez (D-70).
      api.get(`/plan/dias?desde=${hoy}`),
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
   * Hoy comes deslizante (fase 23, D-70): una tarjeta por día, de hoy a 6
   * días después, en una fila que se desliza con el dedo (scroll-snap, del
   * propio navegador) o con las flechas de arriba; los puntos dicen en qué
   * día estoy. Al volver con Atrás, el día en el que estaba (lo guardo en
   * history.state); al llegar de nuevas, hoy.
   * @param {any[] | null} huecos Los de GET /api/plan/dias, de los 7 días.
   * @param {{ productos: any[], tuppers: any[] } | null} inventario
   */
  function crearHoyComes(huecos, inventario) {
    if (!huecos) return crearBloque('hoy', 'Hoy comes', [crearFallo()]);
    const fechas = Array.from({ length: DIAS_HOY_COMES }, (_, indice) => sumarDias(hoy, indice));

    // Una tarjeta por día. role="group" con su nombre: VoiceOver dice "Viernes 5, grupo".
    const tarjetas = fechas.map((fecha, indice) =>
      el(
        'div',
        { class: 'dias__dia', role: 'group', 'aria-label': etiquetaDia(fecha, indice).replace(' · ', ', ') },
        el('ul', { class: 'lista' }, filasDelDia(fecha, huecos, inventario))
      )
    );
    const pista = el('div', { class: 'dias__pista' }, tarjetas);

    const anterior = el(
      'button',
      { class: 'boton-icono', type: 'button', 'aria-label': 'Día anterior', onclick: () => irA(actual - 1) },
      crearIcono('atras')
    );
    const siguiente = el(
      'button',
      { class: 'boton-icono', type: 'button', 'aria-label': 'Día siguiente', onclick: () => irA(actual + 1) },
      crearIcono('adelante')
    );
    const textoDiaActual = el('p', { class: 'dias__fecha' });
    // Los puntos son solo para la vista: el lector ya oye el día con las flechas.
    const puntos = fechas.map(() => el('span', { class: 'dias__punto' }));
    // Lo que oye el lector al cambiar de día, también al deslizar con el dedo.
    const anuncio = el('p', { class: 'solo-lector', 'aria-live': 'polite' });

    const bloque = crearBloque('hoy', 'Hoy comes', [
      el('div', { class: 'dias__nav' }, anterior, textoDiaActual, siguiente),
      pista,
      el('div', { class: 'dias__puntos', 'aria-hidden': 'true' }, puntos),
      anuncio,
      el('ul', { class: 'lista' }, crearFilaVerMas(`/semana/${lunesDe(hoy)}`, 'Ver la semana entera')),
    ]);
    const titulo = bloque.querySelector('h2');

    /** El día que se ve (0 es hoy). -1 hasta que pinto el primero. */
    let actual = -1;

    /**
     * Pongo todo lo de arriba y abajo de la fila con el día que se ve.
     * @param {number} indice
     */
    function marcar(indice) {
      if (indice === actual) return;
      // El primer día que pinto no lo anuncio: el lector ya lo lee al llegar.
      const anunciar = actual !== -1;
      actual = indice;
      const etiqueta = etiquetaDia(fechas[indice], indice);
      titulo.textContent = tituloDia(fechas[indice], indice);
      textoDiaActual.textContent = etiqueta;
      // aria-disabled y no disabled: un botón disabled pierde el foco y el
      // lector deja de encontrarlo; así sigue ahí y dice "atenuado".
      anterior.setAttribute('aria-disabled', String(indice === 0));
      siguiente.setAttribute('aria-disabled', String(indice === fechas.length - 1));
      puntos.forEach((punto, otro) => punto.classList.toggle('dias__punto--activo', otro === indice));
      // Los días que no se ven, inert: el tabulador no salta a una fila
      // escondida (que movería la fila a ese día) y el lector no los lee;
      // a otro día se pasa con las flechas. Deslizar sigue igual: el dedo
      // siempre toca el día que se ve.
      tarjetas.forEach((tarjeta, otro) => {
        tarjeta.inert = otro !== indice;
      });
      if (anunciar) anuncio.textContent = etiqueta.replace(' · ', ', ');
      // Me acuerdo del día en la entrada de Inicio del historial: al volver
      // con Atrás, Inicio la lee. Solo si sigo en Inicio.
      if (bloque.isConnected) history.replaceState({ ...history.state, dia: indice }, '');
    }

    /**
     * Las flechas: deslizo la fila hasta ese día (marcar() lo hace el
     * observador al llegar). Con "Reducir movimiento", sin deslizar (D-56).
     * @param {number} indice
     */
    function irA(indice) {
      if (indice < 0 || indice >= fechas.length) return;
      const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
      pista.scrollTo({ left: tarjetas[indice].offsetLeft, behavior: reducir ? 'auto' : 'smooth' });
    }

    // El día con el que empiezo: el guardado (si vuelvo con Atrás) o hoy.
    const guardado = history.state?.dia;
    const inicial = Number.isInteger(guardado) && guardado >= 0 && guardado < fechas.length ? guardado : 0;
    // ¿Ya he puesto la fila en ese día? Con hoy no hace falta moverla.
    let colocada = inicial === 0;

    // Qué día se ve, lo dice el navegador: la tarjeta que tiene más de la
    // mitad dentro de la fila. Así vale igual con el dedo, con las flechas
    // o si el foco del teclado salta a otro día.
    const VISIBLE = 0.6;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (!colocada) {
          // Coloco la fila aquí y no al crearla: con la flecha Atrás hay una
          // View Transition y los datos pueden llegar antes de que el router
          // ponga Inicio en la página; sin medidas, scrollTo no hace nada.
          // La primera vez que la fila tiene ancho, ya está en la página.
          if (pista.clientWidth === 0) return;
          colocada = true;
          pista.scrollTo({ left: tarjetas[inicial].offsetLeft, behavior: 'auto' });
          // Lo de esta tanda es de antes de moverla (hoy): no lo marco.
          return;
        }
        for (const entrada of entradas) {
          // La proporción y no isIntersecting: la tarjeta que SE VA sigue
          // "intersecting" con un 59 %, y si llega después en la misma tanda
          // me marcaría el día del que me voy.
          if (entrada.intersectionRatio >= VISIBLE) marcar(tarjetas.indexOf(/** @type {HTMLElement} */ (entrada.target)));
        }
      },
      { root: pista, threshold: VISIBLE }
    );
    tarjetas.forEach((tarjeta) => observador.observe(tarjeta));
    // Lo de arriba y abajo ya dice el día inicial, aunque la fila aún no se haya movido.
    marcar(inicial);
    return bloque;
  }

  /**
   * La comida y la cena de un día. Si no sé qué hay en casa (falló el
   * inventario), enseño el plato sin "lo que falta".
   * @param {string} fecha
   * @param {any[]} huecos
   * @param {{ productos: any[], tuppers: any[] } | null} inventario
   */
  function filasDelDia(fecha, huecos, inventario) {
    return TIPOS_COMIDA.map((tipo) => {
      const hueco = huecos.find((otro) => otro.fecha === fecha && otro.tipo === tipo) ?? null;
      const plato = nombrePlato(hueco);
      // Vacío: "Elegir" lleva a Planificar hueco (P-14).
      if (!plato) {
        return crearFila({
          href: `/plan/${fecha}/${tipo}`,
          titulo: ETIQUETAS_TIPO[tipo],
          subtitulo: 'Sin planificar',
          tono: null,
          detalle: 'Elegir',
        });
      }
      return crearFila({
        href: `/plan/${fecha}`,
        titulo: `${ETIQUETAS_TIPO[tipo]} · ${plato}`,
        ...queFalta(hueco, inventario),
      });
    });
  }

  /**
   * Lo que va bajo el plato: "Tienes todo", "Te falta: tomate y cebolla", lo
   * que hay en casa para un plato escrito a mano, cuándo caduca el tupper
   * (D-77) o la nota de "Fuera de casa".
   * @param {any} hueco
   * @param {{ productos: any[], tuppers: any[] } | null} inventario
   * @returns {{ subtitulo?: string, tono?: string | null }}
   */
  function queFalta(hueco, inventario) {
    if (hueco.fueraDeCasa) return hueco.texto ? { subtitulo: hueco.texto, tono: null } : {};
    // Un tupper (D-77): ya está hecho, no hace falta nada más. Digo cuándo
    // caduca, con el tono de siempre (o que ya se consumió).
    if (hueco.tupper) {
      if (hueco.tupper.consumido) return { subtitulo: 'Tupper ya consumido', tono: null };
      const { texto, tono } = avisoCaducidad(hueco.tupper.fechaLimite);
      return { subtitulo: `Tupper · ${texto.toLocaleLowerCase('es')}`, tono };
    }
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
