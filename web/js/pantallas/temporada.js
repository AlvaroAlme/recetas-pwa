/**
 * @file Pantalla Temporada (P-33, fase 19, D-66): se llega desde la tarjeta
 * de Inicio. Debajo del título, el momento ("Diciembre · Navidad en 9
 * días") y dos banners con foto: los productos de temporada (P-34) y el
 * recetario típico (P-35).
 *
 * No pido nada a la API: todo sale de la lista fija de temporada.js, así
 * que la pantalla se ve igual sin red.
 */
import { RECETAS_TIPICAS } from '/compartido/recetasTipicas.js';
import { MOMENTOS, momentoDe, textoCuando } from '/compartido/temporada.js';
import { hoyIso } from '/compartido/fechas.js';
import { crearTarjetaFoto } from '../componentes/tarjetaFoto.js';
import { el } from '../dom.js';

/** Cuántos nombres de receta pongo bajo "Recetario típico". */
const MAX_NOMBRES = 3;

/**
 * "Roscón de Reyes, lombarda con manzana, besugo al horno…": la primera con
 * su mayúscula y las demás con la inicial en minúscula (sin tocar el resto:
 * "de Reyes" sigue con mayúscula).
 * @param {string[]} nombres
 */
export function textoNombres(nombres) {
  const primeras = nombres.slice(0, MAX_NOMBRES).map((nombre, i) => (i === 0 ? nombre : nombre[0].toLocaleLowerCase('es') + nombre.slice(1)));
  return primeras.join(', ') + (nombres.length > MAX_NOMBRES ? '…' : '');
}

/** @returns {import('../router.js').Vista} */
export function pantallaTemporada() {
  const hoy = hoyIso();
  const { recetas } = MOMENTOS[momentoDe(hoy).clave];

  return {
    titulo: 'Temporada',
    atras: '/',
    contenido: el(
      'div',
      { class: 'temporada' },
      el('p', { class: 'temporada__cuando tono--tenue' }, textoCuando(hoy)),
      crearTarjetaFoto({
        href: '/temporada/productos',
        clave: 'banner-productos',
        titulo: 'Productos de temporada',
        subtitulo: 'Explora los productos de temporada para estas fechas',
      }),
      // El banner del recetario lleva la foto de su primera receta (P-33).
      crearTarjetaFoto({
        href: '/temporada/recetas',
        clave: recetas[0],
        titulo: 'Recetario típico',
        subtitulo: textoNombres(recetas.map((clave) => RECETAS_TIPICAS[clave].nombre)),
      })
    ),
  };
}
