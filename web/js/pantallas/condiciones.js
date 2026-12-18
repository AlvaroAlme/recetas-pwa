/**
 * @file Pantalla Condiciones (P-39, D-84): arriba el aviso legal (quién está
 * detrás y cómo contactarme) y luego las condiciones de uso que se aceptan
 * al crear la cuenta. Es pública (se abre sin sesión) y no llama a la API,
 * como la de Privacidad, con la que comparte estilos.
 */
import { CUOTA_CHAT_DIARIA, CUOTA_IA_DIARIA } from '/compartido/constantes.js';
import { el } from '../dom.js';
import { apartado, CORREO_CONTACTO, enlaceCorreo } from './privacidad.js';

/** @returns {import('../router.js').Vista} */
export function pantallaCondiciones() {
  return {
    titulo: 'Condiciones',
    atras: '/',
    contenido: el(
      'article',
      { class: 'privacidad' },
      el('p', {}, 'Lo que aceptas al crear tu cuenta en Stockpot, contado claro.'),
      el('p', { class: 'tono--tenue' }, 'Última actualización: 18 de diciembre de 2026.'),

      apartado(
        'Quién está detrás',
        el('p', {}, 'Stockpot (stockpot.es) es un proyecto personal de Alvaro Almecija, estudiante de Desarrollo de Aplicaciones Web. Es gratis, no tiene publicidad y no vende nada.'),
        el('p', {}, 'Para cualquier cosa, escríbeme a ', enlaceCorreo(), '.')
      ),

      apartado(
        'Qué es Stockpot',
        el('p', {}, 'Una app para apuntar lo que tienes en la nevera, la despensa, el congelador y los tuppers, planificar las comidas de la semana y que te avise antes de que algo caduque. Con ayuda de la IA, lee tus tickets de la compra y te propone recetas con lo que tienes.'),
        el('p', {}, 'Está en pruebas: puede tener fallos, cambiar o dejar de funcionar. Si un día cierra, te avisaré con tiempo.')
      ),

      apartado(
        'Tu cuenta',
        el(
          'ul',
          {},
          el('li', {}, 'Tienes que tener 14 años o más.'),
          el('li', {}, 'Usa tu nombre y un email que sea tuyo: es por donde te llegan los enlaces para recuperar la contraseña.'),
          el('li', {}, 'Tu contraseña es solo tuya. Si crees que alguien la sabe, cámbiala en Perfil › Seguridad.'),
          el('li', {}, 'Lo que se haga desde tu cuenta corre de tu cuenta.')
        )
      ),

      apartado(
        'Tu casa',
        el('p', {}, 'Lo que apuntas en tu casa (productos, tuppers, recetas, el plan y la lista) lo ve y lo puede cambiar todo el que viva en ella. Invita solo a quien quieras que lo vea.')
      ),

      apartado(
        'La IA se puede equivocar',
        el('p', {}, 'La lectura de los tickets, las recetas que te propone y las respuestas del Ayudante las genera una IA (Claude, de Anthropic). Pueden tener errores: revísalas antes de guardarlas o de cocinar.'),
        el('p', {}, el('strong', {}, 'No tienen en cuenta alergias ni intolerancias.'), ' Aunque marques tu alimentación en el Perfil, mira siempre los ingredientes y las etiquetas de lo que vas a comer.'),
        el('p', {}, `Para que el coste sea razonable, cada persona puede leer ${CUOTA_IA_DIARIA} tickets y enviar ${CUOTA_CHAT_DIARIA} mensajes al día, y hay un tope para toda la app. Si se llega, la IA se para hasta el día siguiente y lo demás sigue funcionando.`)
      ),

      apartado(
        'Las caducidades y los avisos son orientativos',
        el('p', {}, 'Stockpot te ayuda a acordarte, pero lo que manda es la fecha del envase y tu propio criterio: si algo huele o pinta mal, no te lo comas. Los avisos pueden llegar tarde o no llegar (depende de tu móvil y de tu conexión).')
      ),

      apartado(
        'Uso razonable',
        el('p', {}, 'No uses Stockpot para nada ilegal, ni intentes saltarte las cuotas, entrar en casas que no son la tuya o hacer que deje de funcionar. Si alguien lo hace, puedo cerrar su cuenta.')
      ),

      apartado(
        'Lo que es de cada uno',
        el('p', {}, 'Lo que apuntas es tuyo. Solo lo guardo y lo uso para que la app funcione, como cuento en la ', el('a', { href: '/privacidad' }, 'privacidad'), '.'),
        el('p', {}, 'El código, el diseño, el nombre y los dibujos de Stockpot son míos. Las fotos de los productos de temporada son de sus autores, con sus licencias (las nombro en los créditos del proyecto).')
      ),

      apartado(
        'Sin garantías',
        el('p', {}, 'Stockpot se ofrece tal cual, sin garantía de que funcione siempre ni de que no tenga errores. No respondo de lo que pase por usarla, salvo en lo que la ley no permita excluir.')
      ),

      apartado('Borrar tu cuenta', el('p', {}, 'Puedes hacerlo cuando quieras en Perfil › Seguridad › Borrar cuenta.')),

      apartado(
        'Si cambian estas condiciones',
        el('p', {}, 'Si cambio algo importante, te lo diré en la app antes de que cuente. Si no estás de acuerdo, puedes borrar tu cuenta.')
      ),

      apartado(
        'Ley',
        el('p', {}, 'Estas condiciones se rigen por la ley española. Si hubiera un conflicto, puedes acudir a los juzgados de tu domicilio.')
      ),

      el('p', {}, 'Mira también la ', el('a', { href: '/privacidad' }, 'privacidad'), '.'),
      // Por si alguien la copia o la imprime: el contacto también en texto.
      el('p', { class: 'tono--tenue' }, `Contacto: ${CORREO_CONTACTO}`)
    ),
  };
}
