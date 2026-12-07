/**
 * @file Pantalla Productos de temporada (P-34, fase 19, D-66): lo que está
 * de temporada hoy, en grupos (lo de la fiesta, fruta, verdura y pescado),
 * cada fila con su dibujo de categoría (D-65) y, a la derecha, una de tres
 * cosas:
 * - "En casa": ya hay un producto así en el inventario.
 * - "En la lista": ya está apuntado en la Lista de la compra, sin tachar.
 * - "+ Lista": un botón que lo apunta. El servidor no repite una línea
 *   (D-54), así que aunque se pulse dos veces solo queda una.
 *
 * Pido a la vez el inventario y la lista. Si falla uno, las filas salen
 * sin ese estado (con "+ Lista"): apuntar de más no rompe nada.
 *
 * D-79: lo que no encaja con mis preferencias alimentarias sale al final de
 * su grupo, atenuado y con su motivo ("Lleva gluten"), o no sale si he
 * pedido ocultarlo.
 */
import { categoriaPorNombre } from '/compartido/categorias.js';
import { choques, llevaProductoDeTemporada, textoChoques } from '/compartido/dietas.js';
import { buscarProductos } from '/compartido/cocina.js';
import { hoyIso } from '/compartido/fechas.js';
import { MOMENTOS, productosDeTemporada } from '/compartido/temporada.js';
import { api, mensajeDeError } from '../api.js';
import { crearNotaAlimentacion, leerAlimentacion, ordenarPorAlimentacion } from '../componentes/alimentacion.js';
import { crearDibujo } from '../componentes/dibujos.js';
import { conMarca, crearAviso, crearCarga } from '../componentes/ui/index.js';
import { el } from '../dom.js';
import { cargarInventarioCompleto } from './receta.js';

/**
 * ¿Hay algo con este nombre en la lista? Con la misma búsqueda que las
 * recetas: "Mandarina" encuentra "Mandarinas" y "Lombarda", "Col lombarda".
 * @param {string} nombre
 * @param {{ nombre: string }[]} cosas
 */
function hayAlgo(nombre, cosas) {
  return buscarProductos({ nombre }, cosas).length > 0;
}

/** @returns {import('../router.js').Vista} */
export function pantallaProductosTemporada() {
  const hoy = hoyIso();
  const zona = el('div', { class: 'temporada' });
  // Si falla un "+ Lista", el aviso sale aquí, arriba.
  const avisos = el('div', { 'aria-live': 'polite' });

  async function cargar() {
    zona.replaceChildren(crearCarga('Mirando lo que hay en casa…'));
    const [[inventario, lista], alimentacion] = await Promise.all([
      Promise.allSettled([cargarInventarioCompleto(), api.get('/lista')]),
      leerAlimentacion(),
    ]);
    // Lo que hay de verdad: un producto con cantidad 0 está agotado, no "en casa".
    const enCasa = inventario.status === 'fulfilled' ? inventario.value.productos.filter((producto) => producto.cantidad > 0) : [];
    const apuntadas = lista.status === 'fulfilled' ? lista.value.lineas.filter((linea) => linea.compradaEn === null) : [];

    const { momento, fiesta, fruta, verdura, pescado } = productosDeTemporada(hoy);
    const grupos = [
      { clave: 'fiesta', titulo: `Para ${MOMENTOS[momento.clave].corto}`, nombres: fiesta },
      { clave: 'fruta', titulo: 'Fruta', nombres: fruta },
      { clave: 'verdura', titulo: 'Verdura', nombres: verdura },
      { clave: 'pescado', titulo: 'Pescado', nombres: pescado },
    ];
    // D-79: en cada grupo, lo que no encaja al final (o fuera).
    let fuera = 0;
    const ordenados = grupos.map((grupo) => {
      const { lista: filas, fuera: deEste } = ordenarPorAlimentacion(
        grupo.nombres,
        (nombre) => choques(llevaProductoDeTemporada(nombre, grupo.clave), alimentacion.dietas),
        alimentacion.ocultar
      );
      fuera += deEste;
      return { ...grupo, filas };
    });
    zona.replaceChildren(
      ...[crearNotaAlimentacion(alimentacion, fuera)].filter(Boolean),
      avisos,
      // Un grupo vacío (el pescado de noviembre, la fiesta en una estación, o
      // todo oculto por la alimentación) no sale.
      ...ordenados.filter(({ filas }) => filas.length > 0).map((grupo) => crearGrupo(grupo, enCasa, apuntadas))
    );
  }

  /**
   * Un grupo: su título (h2) y una fila por producto. Si no encaja con mi
   * alimentación, la fila va atenuada y dice por qué (D-79).
   * @param {{ clave: string, titulo: string, filas: { cosa: string, choques: import('/compartido/dietas.js').Lleva[] }[] }} grupo
   * @param {{ nombre: string }[]} enCasa
   * @param {{ nombre: string }[]} apuntadas
   */
  function crearGrupo({ clave, titulo, filas }, enCasa, apuntadas) {
    const id = `temporada-${clave}`;
    return el(
      'section',
      { class: 'seccion temporada__grupo', 'aria-labelledby': id },
      el('h2', { class: 'titulo-seccion', id }, titulo),
      el(
        'ul',
        { class: 'lista' },
        filas.map(({ cosa: nombre, choques: motivos }) =>
          el(
            'li',
            { class: motivos.length > 0 ? 'fila fila--no-encaja' : 'fila' },
            crearDibujo(categoriaPorNombre(nombre)),
            el(
              'span',
              { class: 'fila__textos' },
              el('span', { class: 'fila__titulo' }, nombre),
              // "Lleva pescado" en una merluza sonaría raro: el pescado ES pescado.
              motivos.length > 0 &&
                el('span', { class: 'fila__subtitulo fila__subtitulo--texto' }, clave === 'pescado' ? 'Es pescado' : textoChoques(motivos))
            ),
            crearEstado(nombre, enCasa, apuntadas)
          )
        )
      )
    );
  }

  /**
   * Lo de la derecha de la fila: "En casa", "En la lista" o el botón.
   * @param {string} nombre
   * @param {{ nombre: string }[]} enCasa
   * @param {{ nombre: string }[]} apuntadas
   * @returns {HTMLElement}
   */
  function crearEstado(nombre, enCasa, apuntadas) {
    if (hayAlgo(nombre, enCasa)) return el('span', { class: 'temporada__estado tono--exito' }, 'En casa');
    if (hayAlgo(nombre, apuntadas)) return crearEnLaLista();

    const boton = el(
      'button',
      {
        class: 'boton boton--secundario boton--ajustado temporada__apuntar',
        type: 'button',
        'data-escribe': true,
        // El lector oye qué apunto, no solo "+ Lista".
        'aria-label': `Apuntar «${nombre}» en la lista`,
        onclick: apuntar,
      },
      conMarca('+ Lista')
    );

    async function apuntar() {
      boton.disabled = true;
      avisos.replaceChildren();
      try {
        await api.post('/lista', { nombre });
        // El botón desaparece: el foco pasa al texto que lo sustituye, para
        // no perderlo (se iría al principio de la página).
        const hecho = crearEnLaLista();
        boton.replaceWith(hecho);
        hecho.focus();
      } catch (error) {
        boton.disabled = false;
        avisos.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, `No se ha podido apuntar «${nombre}».`) }));
      }
    }

    return boton;
  }

  /** "En la lista", que puede recibir el foco (tras apuntar) pero no con Tab. */
  function crearEnLaLista() {
    return el('span', { class: 'temporada__estado tono--tenue', tabindex: '-1' }, 'En la lista');
  }

  cargar();
  return { titulo: 'Productos de temporada', atras: '/temporada', contenido: zona };
}
