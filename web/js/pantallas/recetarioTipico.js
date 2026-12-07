/**
 * @file Pantalla Recetario típico (P-35, fase 19, D-66): las recetas
 * típicas del momento (de 2 a 4), cada una una tarjeta con su foto, que
 * abre la receta (/temporada/recetas/:clave).
 *
 * Como Temporada, sale entera de la lista fija: sin API y sin red. Las
 * fotos van "perezosas": solo se piden cuando están cerca de verse.
 *
 * D-79: las que no encajan con mi alimentación salen al final, con su
 * motivo, o no salen si he pedido ocultarlas.
 */
import { choquesReceta, textoChoques } from '/compartido/dietas.js';
import { partesReceta } from '/compartido/formato.js';
import { hoyIso } from '/compartido/fechas.js';
import { RECETAS_TIPICAS } from '/compartido/recetasTipicas.js';
import { MOMENTOS, momentoDe, textoCuando } from '/compartido/temporada.js';
import { crearNotaAlimentacion, leerAlimentacion, ordenarPorAlimentacion } from '../componentes/alimentacion.js';
import { crearTarjetaFoto } from '../componentes/tarjetaFoto.js';
import { el } from '../dom.js';

/** @returns {import('../router.js').Vista} */
export function pantallaRecetarioTipico() {
  const hoy = hoyIso();
  const { recetas } = MOMENTOS[momentoDe(hoy).clave];
  const zona = el('div', { class: 'temporada' });

  /** Mi alimentación suele estar ya en memoria (yo.js): casi nunca espera. */
  async function pintar() {
    const alimentacion = await leerAlimentacion();
    const { lista, fuera } = ordenarPorAlimentacion(
      recetas,
      (clave) => choquesReceta(RECETAS_TIPICAS[clave], alimentacion.dietas),
      alimentacion.ocultar
    );
    zona.replaceChildren(
      // Lo mismo que en Temporada: "Diciembre · Navidad en 9 días", "Otoño · noviembre".
      el('p', { class: 'temporada__cuando tono--tenue' }, textoCuando(hoy)),
      ...[crearNotaAlimentacion(alimentacion, fuera)].filter(Boolean),
      ...lista.map(({ cosa: clave, choques }, i) =>
        crearTarjetaFoto({
          href: `/temporada/recetas/${clave}`,
          clave,
          titulo: RECETAS_TIPICAS[clave].nombre,
          subtitulo: partesReceta(RECETAS_TIPICAS[clave]).join(' · '),
          nota: choques.length > 0 ? textoChoques(choques) : undefined,
          // La primera se ve nada más entrar; las demás, cuando bajes.
          perezosa: i > 0,
        })
      )
    );
  }

  pintar();
  return { titulo: 'Recetario típico', atras: '/temporada', contenido: zona };
}
