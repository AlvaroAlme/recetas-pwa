/**
 * @file Pantalla Recetario típico (P-35, fase 19, D-66): las recetas
 * típicas del momento (de 2 a 4), cada una una tarjeta con su foto, que
 * abre la receta (/temporada/recetas/:clave).
 *
 * Como Temporada, sale entera de la lista fija: sin API y sin red. Las
 * fotos van "perezosas": solo se piden cuando están cerca de verse.
 */
import { partesReceta } from '/compartido/formato.js';
import { hoyIso } from '/compartido/fechas.js';
import { RECETAS_TIPICAS } from '/compartido/recetasTipicas.js';
import { MOMENTOS, momentoDe, textoCuando } from '/compartido/temporada.js';
import { crearTarjetaFoto } from '../componentes/tarjetaFoto.js';
import { el } from '../dom.js';

/** @returns {import('../router.js').Vista} */
export function pantallaRecetarioTipico() {
  const hoy = hoyIso();
  const { recetas } = MOMENTOS[momentoDe(hoy).clave];

  return {
    titulo: 'Recetario típico',
    atras: '/temporada',
    contenido: el(
      'div',
      { class: 'temporada' },
      // Lo mismo que en Temporada: "Diciembre · Navidad en 9 días", "Otoño · noviembre".
      el('p', { class: 'temporada__cuando tono--tenue' }, textoCuando(hoy)),
      recetas.map((clave, i) =>
        crearTarjetaFoto({
          href: `/temporada/recetas/${clave}`,
          clave,
          titulo: RECETAS_TIPICAS[clave].nombre,
          subtitulo: partesReceta(RECETAS_TIPICAS[clave]).join(' · '),
          // La primera se ve nada más entrar; las demás, cuando bajes.
          perezosa: i > 0,
        })
      )
    ),
  };
}
