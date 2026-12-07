/**
 * @file Pantalla Receta típica (P-35, fase 19, D-66): una de las recetas de
 * temporada (/temporada/recetas/roscon-de-reyes). Se ve como una receta
 * (P-11): la foto, los datos, "Tienes N de M" y los ingredientes y pasos,
 * de solo lectura. En el pie, dos botones:
 * - "Guardar en mi recetario" (principal): la copia con POST /api/recetas y
 *   abre la receta guardada. Si ya hay una con el mismo nombre, el botón
 *   dice "Ver en mi recetario" y lleva a ella, sin copiar dos veces.
 * - "Adaptarla con el Ayudante" (secundario): abre el Ayudante con la
 *   pregunta escrita y SIN enviarla, como "Usar pronto" (D-61).
 *
 * La receta sale de la lista fija (el router ya ha comprobado la clave);
 * a la API solo le pido el inventario y mis recetas.
 */
import { ingredientesQueChocan, textoDietas } from '/compartido/dietas.js';
import { RECETAS_TIPICAS } from '/compartido/recetasTipicas.js';
import { claveNombre } from '/compartido/texto.js';
import { api, mensajeDeError } from '../api.js';
import { leerAlimentacion } from '../componentes/alimentacion.js';
import { crearFoto } from '../componentes/tarjetaFoto.js';
import { crearAviso, crearCarga, ponerCargando } from '../componentes/ui/index.js';
import { crearVistaReceta } from '../componentes/vistaReceta.js';
import { el } from '../dom.js';
import { navegar } from '../router.js';
import { cargarInventarioCompleto } from './receta.js';

/**
 * La pregunta que dejo escrita en el Ayudante. La inicial en minúscula
 * (va en mitad de la frase), sin tocar el resto: "roscón de Reyes".
 * @param {string} nombre
 */
export function preguntaAdaptar(nombre) {
  return `¿Me adaptas la receta de ${nombre[0].toLocaleLowerCase('es')}${nombre.slice(1)} a lo que tengo en casa?`;
}

/**
 * @param {{ parametros: Record<string, string> }} entrada
 * @returns {import('../router.js').Vista}
 */
export function pantallaRecetaTipica({ parametros }) {
  const { clave } = parametros;
  const receta = RECETAS_TIPICAS[clave];
  const zona = el('div', { class: 'temporada' });
  const avisos = el('div', { 'aria-live': 'polite' });
  // Los botones no salen hasta saber si ya la tengo (si no, "Guardar" podría copiarla dos veces).
  const ranura = el('div', { class: 'pie__ranura' });

  async function cargar() {
    zona.replaceChildren(crearCarga('Mirando lo que hay en casa…'));
    // allSettled: sin inventario la receta se ve igual (sin "lo que tengo");
    // sin mis recetas, "Guardar" sale siempre.
    const [[inventario, mias], alimentacion] = await Promise.all([
      Promise.allSettled([cargarInventarioCompleto(), api.get('/recetas')]),
      leerAlimentacion(),
    ]);
    // D-79: si no encaja con mi alimentación, lo digo arriba y con qué ingredientes.
    const chocan = ingredientesQueChocan(receta, alimentacion.dietas);
    const { productos, tuppers } = inventario.status === 'fulfilled' ? inventario.value : { productos: [], tuppers: [] };
    const yaGuardada =
      mias.status === 'fulfilled' ? mias.value.recetas.find((mia) => claveNombre(mia.nombre) === claveNombre(receta.nombre)) : undefined;

    zona.replaceChildren(
      crearFoto({ clave }),
      ...(chocan.length > 0
        ? [
            crearAviso({
              tipo: 'aviso',
              mensaje: `No encaja con tu alimentación (${textoDietas(alimentacion.dietas)}): lleva ${new Intl.ListFormat('es', { type: 'conjunction' }).format(chocan.map((nombre) => nombre.toLocaleLowerCase('es')))}.`,
            }),
          ]
        : []),
      avisos,
      ...(inventario.status === 'rejected' ? [crearAviso({ mensaje: 'No se ha podido mirar lo que hay en casa.' })] : []),
      crearVistaReceta({ receta, productos, tuppers, conRaciones: true })
    );
    // Como en Receta (P-11): el secundario a la izquierda y el principal a la derecha.
    ranura.replaceChildren(crearAdaptar(), yaGuardada ? crearVer(yaGuardada.id) : crearGuardar());
  }

  /** "Ver en mi recetario": ya la tengo, no la copio otra vez. */
  function crearVer(id) {
    return el('a', { class: 'boton boton--primario', href: `/receta/${id}` }, 'Ver en mi recetario');
  }

  function crearGuardar() {
    const boton = el('button', { class: 'boton boton--primario', type: 'button', 'data-escribe': true, onclick: guardar }, 'Guardar en mi recetario');

    async function guardar() {
      ponerCargando(boton, true, 'Guardando…');
      avisos.replaceChildren();
      try {
        // Tal cual: una prueba comprueba que todas pasan validarReceta().
        const { nombre, raciones, minutos, dificultad, ingredientes, pasos } = receta;
        const { id } = await api.post('/recetas', { nombre, raciones, minutos, dificultad, ingredientes, pasos });
        navegar(`/receta/${id}`, { mensaje: `«${nombre}» guardada en tu recetario.` });
      } catch (error) {
        ponerCargando(boton, false);
        avisos.replaceChildren(crearAviso({ mensaje: mensajeDeError(error, 'No se ha podido guardar la receta.') }));
      }
    }

    return boton;
  }

  /** Abre el Ayudante con la pregunta escrita; enviarla lo decide la persona. */
  function crearAdaptar() {
    return el(
      'a',
      {
        class: 'boton boton--secundario',
        href: '/ayudante',
        onclick: (evento) => {
          evento.preventDefault();
          navegar('/ayudante', { mensaje: { pregunta: preguntaAdaptar(receta.nombre) } });
        },
      },
      'Adaptarla con el Ayudante'
    );
  }

  cargar();
  return { titulo: receta.nombre, atras: '/temporada/recetas', contenido: zona, pie: [ranura] };
}
